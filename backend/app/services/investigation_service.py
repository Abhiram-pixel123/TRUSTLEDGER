import json
import logging
from typing import Any
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.agents.prompts import REFLECTION_QUERY
from app.core.exceptions import HindsightUnavailable
from app.database.models import (
    AuditLog,
    Incident,
    IncidentRelationship,
    Investigation,
    InvestigationFinding,
)
from app.schemas.investigation import InvestigationAnalysis
from app.services.hindsight_service import HindsightService
from app.services.pattern_service import find_related_incidents
from app.services.report_service import build_report, fallback_analysis

logger = logging.getLogger("trustledger.investigations")


def create_investigation(
    db: Session,
    *,
    organization_id: UUID,
    actor_id: UUID,
    incident_id: UUID,
    hindsight: HindsightService,
) -> Investigation | None:
    incident = db.scalar(
        select(Incident)
        .where(
            Incident.id == incident_id,
            Incident.organization_id == organization_id,
        )
        .options(selectinload(Incident.evidence), selectinload(Incident.entity_links))
    )
    if incident is None:
        return None

    related = find_related_incidents(db, organization_id, incident)
    recalled: list[dict[str, Any]] = []
    reflection: str | None = None
    reflection_sources: list[dict[str, Any]] = []
    degraded_reason: str | None = None
    analysis = fallback_analysis(incident)
    memory_used = False

    from app.database.models import Organization

    organization = db.get(Organization, organization_id)
    if organization is None:
        raise RuntimeError("Incident organization is missing")

    context = _build_context(incident, related)
    try:
        recalled = hindsight.recall(
            bank_id=organization.hindsight_bank_id,
            query=(
                f"Prior vendor-payment fraud or BEC incidents related to "
                f"{incident.title}: {incident.description}"
            ),
        )
        memory_used = bool(recalled)
        reflection, structured, reflection_sources = hindsight.reflect(
            bank_id=organization.hindsight_bank_id,
            query=REFLECTION_QUERY.format(context=context),
            response_schema=InvestigationAnalysis.model_json_schema(),
        )
        if structured is None:
            raise HindsightUnavailable(
                "Hindsight reflection did not return structured analysis"
            )
        analysis = InvestigationAnalysis.model_validate(structured)
        evidence_ids = {item.id for item in incident.evidence}
        proposed_evidence_ids = {
            evidence_id
            for finding in [*analysis.observations, *analysis.hypotheses]
            for evidence_id in finding.evidence_ids
        }
        if not proposed_evidence_ids.issubset(evidence_ids):
            raise HindsightUnavailable(
                "Hindsight analysis cited evidence outside this incident"
            )
    except HindsightUnavailable as exc:
        degraded_reason = str(exc)
        logger.warning(
            "Investigation completed in degraded mode",
            extra={"organization_id": str(organization_id)},
        )
        analysis = fallback_analysis(incident)
    except ValidationError:
        degraded_reason = "Hindsight reflection returned invalid structured analysis"
        logger.warning(
            "Hindsight structured analysis failed validation",
            extra={"organization_id": str(organization_id)},
        )
        analysis = fallback_analysis(incident)

    report = build_report(
        incident.evidence,
        analysis,
        recalled,
        related,
        reflection=reflection,
        reflection_sources=reflection_sources,
        degraded_reason=degraded_reason,
    )
    investigation = Investigation(
        incident_id=incident.id,
        summary=analysis.summary,
        risk_level=analysis.risk_level,
        confidence=analysis.confidence,
        status="degraded" if degraded_reason else "completed",
        memory_used=memory_used,
        report=report,
    )
    db.add(investigation)
    db.flush()

    for observation in analysis.observations:
        db.add(
            InvestigationFinding(
                investigation_id=investigation.id,
                finding=observation.finding,
                classification="observation",
                confidence=analysis.confidence,
                verification_status="unverified",
                evidence_ids=[str(item) for item in observation.evidence_ids],
            )
        )
    for hypothesis in analysis.hypotheses:
        db.add(
            InvestigationFinding(
                investigation_id=investigation.id,
                finding=hypothesis.finding,
                classification="hypothesis",
                confidence=analysis.confidence,
                verification_status="unverified",
                evidence_ids=[str(item) for item in hypothesis.evidence_ids],
            )
        )
    for evidence in incident.evidence:
        db.add(
            InvestigationFinding(
                investigation_id=investigation.id,
                finding=(
                    f"Submitted evidence record {evidence.id} describes: "
                    f"{evidence.description}"
                ),
                classification="source_record",
                confidence="low",
                verification_status="unverified",
                evidence_ids=[str(evidence.id)],
            )
        )
    _store_relationships(db, incident.id, related)
    db.add(
        AuditLog(
            organization_id=organization_id,
            actor_id=actor_id,
            action="investigation.completed" if not degraded_reason else "investigation.degraded",
            resource_type="investigation",
            resource_id=str(investigation.id),
            details={
                "incident_id": str(incident.id),
                "memory_used": memory_used,
                "finding_count": len(analysis.observations) + len(analysis.hypotheses),
                "evidence_count": len(incident.evidence),
            },
        )
    )
    db.commit()
    db.refresh(investigation)
    return investigation


def get_investigation(
    db: Session, organization_id: UUID, investigation_id: UUID
) -> Investigation | None:
    return db.scalar(
        select(Investigation)
        .join(Incident, Incident.id == Investigation.incident_id)
        .where(
            Investigation.id == investigation_id,
            Incident.organization_id == organization_id,
        )
        .options(selectinload(Investigation.findings))
    )


def _build_context(incident: Incident, related: list[dict[str, Any]]) -> str:
    return json.dumps(
        {
            "new_incident": {
                "incident_id": str(incident.id),
                "title": incident.title,
                "description": incident.description,
                "incident_type": incident.incident_type,
                "event_date": (
                    incident.occurred_at.isoformat() if incident.occurred_at else None
                ),
                "severity": incident.severity,
                "evidence": [
                    {
                        "evidence_id": str(item.id),
                        "evidence_type": item.evidence_type,
                        "description": item.description,
                        "source_reference": item.source_reference,
                    }
                    for item in incident.evidence
                ],
            },
            "related_operational_incidents": [
                {
                    **item,
                    "incident_id": str(item["incident_id"]),
                }
                for item in related
            ],
        },
        sort_keys=True,
    )


def _store_relationships(
    db: Session, incident_id: UUID, related: list[dict[str, Any]]
) -> None:
    for item in related:
        target_id = item["incident_id"]
        relationship_type = "shared_entity"
        exists = db.scalar(
            select(IncidentRelationship).where(
                IncidentRelationship.source_incident_id == incident_id,
                IncidentRelationship.target_incident_id == target_id,
                IncidentRelationship.relationship_type == relationship_type,
            )
        )
        if exists is not None:
            continue
        shared_entities = item["shared_entities"]
        db.add(
            IncidentRelationship(
                source_incident_id=incident_id,
                target_incident_id=target_id,
                relationship_type=relationship_type,
                explanation=(
                    "These records share explicitly extracted entity identifiers. "
                    "This is a proposed lead, not evidence of wrongdoing."
                ),
                supporting_evidence=shared_entities,
                verification_status="proposed",
            )
        )
