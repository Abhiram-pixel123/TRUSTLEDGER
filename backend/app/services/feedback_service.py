import json
from typing import Any
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import IdempotencyConflict
from app.database.models import (
    AuditLog,
    Feedback,
    Incident,
    IncidentRelationship,
    Investigation,
    InvestigationFinding,
    MemoryRetention,
)
from app.schemas.feedback import FeedbackCreate, FeedbackRead
from app.services.hindsight_service import HindsightService
from app.services.memory_retention_service import attempt_retention


def create_feedback(
    db: Session,
    *,
    organization_id: UUID,
    reviewer_id: UUID,
    payload: FeedbackCreate,
    hindsight: HindsightService,
) -> FeedbackRead | None:
    existing = db.scalar(
        select(Feedback).where(
            Feedback.organization_id == organization_id,
            Feedback.idempotency_key == payload.idempotency_key,
        )
    )
    if existing is not None:
        if not _same_request(existing, payload):
            raise IdempotencyConflict(
                "Idempotency-Key was already used for a different feedback request"
            )
        return _feedback_response(db, existing)

    investigation = db.scalar(
        select(Investigation)
        .join(Incident, Incident.id == Investigation.incident_id)
        .where(
            Investigation.id == payload.investigation_id,
            Incident.organization_id == organization_id,
        )
    )
    if investigation is None:
        return None

    finding: InvestigationFinding | None = None
    relationship: IncidentRelationship | None = None
    if payload.finding_id is not None:
        finding = db.scalar(
            select(InvestigationFinding).where(
                InvestigationFinding.id == payload.finding_id,
                InvestigationFinding.investigation_id == investigation.id,
            )
        )
        if finding is None:
            return None
        finding.verification_status = (
            "rejected" if payload.decision == "reject" else "confirmed"
        )
    else:
        relationship = db.scalar(
            select(IncidentRelationship)
            .join(
                Incident,
                Incident.id == IncidentRelationship.source_incident_id,
            )
            .where(
                IncidentRelationship.id == payload.relationship_id,
                Incident.organization_id == organization_id,
                or_(
                    IncidentRelationship.source_incident_id
                    == investigation.incident_id,
                    IncidentRelationship.target_incident_id
                    == investigation.incident_id,
                ),
            )
        )
        if relationship is None:
            return None
        relationship.verification_status = (
            "rejected" if payload.decision == "reject" else "confirmed"
        )

    feedback = Feedback(
        organization_id=organization_id,
        investigation_id=investigation.id,
        finding_id=finding.id if finding is not None else None,
        relationship_id=relationship.id if relationship is not None else None,
        reviewer_id=reviewer_id,
        decision=payload.decision,
        correction=payload.correction,
        idempotency_key=payload.idempotency_key,
    )
    db.add(feedback)
    db.flush()

    retention_content = _feedback_memory_content(
        feedback=feedback,
        incident_id=investigation.incident_id,
        finding=finding,
        relationship=relationship,
    )
    retention = MemoryRetention(
        organization_id=organization_id,
        document_id=f"feedback-{feedback.id}",
        content=json.dumps(retention_content, sort_keys=True),
        metadata_json={
            "feedback_id": str(feedback.id),
            "investigation_id": str(investigation.id),
            "incident_id": str(investigation.incident_id),
            "verification_status": (
                "rejected" if payload.decision == "reject" else "human_verified"
            ),
            "source": "investigator_feedback",
        },
        status="pending",
    )
    db.add(retention)
    db.add(
        AuditLog(
            organization_id=organization_id,
            actor_id=reviewer_id,
            action="investigation.feedback_submitted",
            resource_type="feedback",
            resource_id=str(feedback.id),
            details={
                "investigation_id": str(investigation.id),
                "decision": payload.decision,
                "target_type": "finding" if finding is not None else "relationship",
            },
        )
    )
    db.commit()
    db.refresh(feedback)
    retained = attempt_retention(db, organization_id, retention, hindsight)
    return FeedbackRead.model_validate(feedback).model_copy(
        update={"memory_status": "retained" if retained else retention.status}
    )


def list_feedback(
    db: Session, organization_id: UUID, investigation_id: UUID
) -> list[FeedbackRead] | None:
    investigation_exists = db.scalar(
        select(Investigation.id)
        .join(Incident, Incident.id == Investigation.incident_id)
        .where(
            Investigation.id == investigation_id,
            Incident.organization_id == organization_id,
        )
    )
    if investigation_exists is None:
        return None
    feedback_rows = db.scalars(
        select(Feedback)
        .where(
            Feedback.organization_id == organization_id,
            Feedback.investigation_id == investigation_id,
        )
        .order_by(Feedback.created_at)
    ).all()
    return [_feedback_response(db, item) for item in feedback_rows]


def _feedback_response(db: Session, feedback: Feedback) -> FeedbackRead:
    retention = db.scalar(
        select(MemoryRetention).where(
            MemoryRetention.organization_id == feedback.organization_id,
            MemoryRetention.document_id == f"feedback-{feedback.id}",
        )
    )
    return FeedbackRead.model_validate(feedback).model_copy(
        update={"memory_status": retention.status if retention else "pending"}
    )


def _same_request(feedback: Feedback, payload: FeedbackCreate) -> bool:
    return (
        feedback.investigation_id == payload.investigation_id
        and feedback.finding_id == payload.finding_id
        and feedback.relationship_id == payload.relationship_id
        and feedback.decision == payload.decision
        and feedback.correction == payload.correction
    )


def _feedback_memory_content(
    *,
    feedback: Feedback,
    incident_id: UUID,
    finding: InvestigationFinding | None,
    relationship: IncidentRelationship | None,
) -> dict[str, Any]:
    content: dict[str, Any] = {
        "feedback_id": str(feedback.id),
        "investigation_id": str(feedback.investigation_id),
        "incident_id": str(incident_id),
        "reviewer_id": str(feedback.reviewer_id),
        "decision": feedback.decision,
    }
    if finding is not None:
        content["original_ai_finding"] = finding.finding
        content["finding_classification"] = finding.classification
        content["finding_verification_status"] = finding.verification_status
        content["evidence_ids"] = finding.evidence_ids
        if feedback.decision == "reject":
            content["knowledge_label"] = "rejected hypothesis; not a confirmed fact"
        elif feedback.decision == "correct":
            content["knowledge_label"] = "human-verified correction"
            content["verified_correction"] = feedback.correction or ""
        else:
            content["knowledge_label"] = "human-confirmed finding"
    if relationship is not None:
        content["relationship_type"] = relationship.relationship_type
        content["relationship_status"] = relationship.verification_status
        content["relationship_explanation"] = relationship.explanation
        content["supporting_evidence"] = relationship.supporting_evidence
        if feedback.decision == "reject":
            content["knowledge_label"] = "rejected relationship; not a confirmed fact"
        elif feedback.decision == "correct":
            content["knowledge_label"] = "human-verified relationship correction"
            content["verified_correction"] = feedback.correction or ""
        else:
            content["knowledge_label"] = "human-confirmed relationship"
    return content
