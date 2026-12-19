from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.api.routes.auth import DEMO_EMAIL, DEMO_ORG_NAME
from app.database.models import (
    AuditLog,
    Evidence,
    Incident,
    MemoryRetention,
    Organization,
    User,
)
from app.schemas.incident import IncidentCreate
from app.services.evidence_service import evidence_content_hash
from app.services.hindsight_service import HindsightService
from app.services.incident_service import (
    _attach_entities,
    _merge_entity_mentions,
    _queue_incident_memory,
)
from app.services.memory_retention_service import attempt_retention


@dataclass(frozen=True)
class DemoSeedResult:
    organization_id: UUID
    created_incidents: int
    skipped_incidents: int


def seed_demo_incidents(
    db: Session,
    records: list[dict[str, Any]],
    hindsight: HindsightService,
) -> DemoSeedResult:
    prepared = _validate_records(records)
    incident_ids: list[UUID] = []
    skipped = 0

    with db.begin():
        organizations = list(
            db.scalars(
                select(Organization).where(Organization.name == DEMO_ORG_NAME)
            ).all()
        )
        if len(organizations) != 1:
            raise RuntimeError(
                "Expected exactly one TrustLedger Demo Organization; refusing to seed"
            )
        organization = organizations[0]

        demo_users = list(
            db.scalars(select(User).where(User.email == DEMO_EMAIL)).all()
        )
        if len(demo_users) != 1 or demo_users[0].organization_id != organization.id:
            raise RuntimeError(
                "Expected the demo account to belong to the demo organization; "
                "refusing to seed"
            )
        demo_user = demo_users[0]

        if db.get_bind().dialect.name == "postgresql":
            db.execute(
                text("SELECT pg_advisory_xact_lock(hashtext(:lock_key))"),
                {"lock_key": f"trustledger-demo-seed:{organization.id}"},
            )

        for source_reference, payload in prepared:
            existing = db.scalar(
                select(Incident)
                .join(Evidence, Evidence.incident_id == Incident.id)
                .where(
                    Incident.organization_id == organization.id,
                    Evidence.source_reference == source_reference,
                )
            )
            if existing is not None:
                if existing.title != payload.title:
                    raise RuntimeError(
                        "A demo seed evidence reference belongs to a different "
                        "incident; refusing to seed"
                    )
                skipped += 1
                incident_ids.append(existing.id)
                continue

            incident = Incident(
                organization_id=organization.id,
                title=payload.title,
                description=payload.description,
                incident_type=payload.incident_type,
                occurred_at=payload.occurred_at,
                severity=payload.severity,
                status="open",
            )
            db.add(incident)
            db.flush()

            evidence_rows = [
                Evidence(
                    incident_id=incident.id,
                    evidence_type=item.evidence_type,
                    description=item.description,
                    source_reference=item.source_reference,
                    content_hash=evidence_content_hash(item),
                )
                for item in payload.evidence
            ]
            db.add_all(evidence_rows)
            db.flush()

            mentions, supplied_keys = _merge_entity_mentions(
                payload.title, payload.description, payload.entities
            )
            _attach_entities(
                db,
                organization.id,
                incident.id,
                list(mentions.values()),
                supplied_keys,
            )
            db.flush()
            _queue_incident_memory(db, organization.id, incident)
            db.add(
                AuditLog(
                    organization_id=organization.id,
                    actor_id=demo_user.id,
                    action="incident.created",
                    resource_type="incident",
                    resource_id=str(incident.id),
                    details={
                        "incident_type": incident.incident_type,
                        "source": "demo_seed",
                    },
                )
            )
            incident_ids.append(incident.id)

    for incident_id in incident_ids:
        retention = db.scalar(
            select(MemoryRetention).where(
                MemoryRetention.organization_id == organization.id,
                MemoryRetention.document_id == f"incident-{incident_id}",
            )
        )
        if retention is None:
            raise RuntimeError(
                f"Demo incident {incident_id} is missing its memory retention record"
            )
        if retention.status != "retained":
            attempt_retention(db, organization.id, retention, hindsight)

    return DemoSeedResult(
        organization_id=organization.id,
        created_incidents=len(incident_ids) - skipped,
        skipped_incidents=skipped,
    )


def _validate_records(
    records: list[dict[str, Any]],
) -> list[tuple[str, IncidentCreate]]:
    prepared: list[tuple[str, IncidentCreate]] = []
    seen_references: set[str] = set()
    for record in records:
        if not isinstance(record, dict):
            raise ValueError("Each demo seed record must be a JSON object")
        if record.get("synthetic") is not True:
            raise ValueError("Demo seed data must contain only synthetic incidents")
        payload = IncidentCreate.model_validate(record)
        references = {
            item.source_reference
            for item in payload.evidence
            if item.source_reference is not None
        }
        if len(references) != 1:
            raise ValueError(
                "Each demo incident must have exactly one stable evidence reference"
            )
        source_reference = references.pop()
        if not source_reference.startswith("demo://"):
            raise ValueError("Demo evidence references must use the demo:// scheme")
        if source_reference in seen_references:
            raise ValueError("Demo seed evidence references must be unique")
        seen_references.add(source_reference)
        prepared.append((source_reference, payload))
    if not prepared:
        raise ValueError("Demo seed data must contain at least one incident")
    return prepared
