import json
import logging
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from app.database.models import (
    Entity,
    Evidence,
    Incident,
    IncidentEntity,
    MemoryRetention,
)
from app.schemas.incident import EntityInput, IncidentCreate, IncidentRead, IncidentUpdate
from app.services.audit_service import record_audit
from app.services.evidence_service import evidence_content_hash
from app.services.extraction_service import ExtractedEntity, extract_entities, normalize_entity
from app.services.hindsight_service import HindsightService
from app.services.memory_retention_service import attempt_retention

logger = logging.getLogger("trustledger.incidents")


def create_incident(
    db: Session,
    *,
    organization_id: UUID,
    actor_id: UUID,
    payload: IncidentCreate,
    hindsight: HindsightService,
) -> IncidentRead:
    incident = Incident(
        organization_id=organization_id,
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

    extracted, supplied_keys = _merge_entity_mentions(
        payload.title, payload.description, payload.entities
    )
    _attach_entities(
        db, organization_id, incident.id, list(extracted.values()), supplied_keys
    )

    db.flush()
    retention = _queue_incident_memory(db, organization_id, incident)
    record_audit(
        db,
        organization_id=organization_id,
        actor_id=actor_id,
        action="incident.created",
        resource_type="incident",
        resource_id=incident.id,
        details={"incident_type": incident.incident_type},
    )
    db.commit()
    db.refresh(incident)

    retained = attempt_retention(db, organization_id, retention, hindsight)
    db.refresh(incident)
    result = IncidentRead.model_validate(incident)
    return result.model_copy(
        update={"memory_status": "retained" if retained else retention.status}
    )


def list_incidents(
    db: Session, organization_id: UUID, *, offset: int = 0, limit: int = 50
) -> list[Incident]:
    statement = (
        select(Incident)
        .where(Incident.organization_id == organization_id)
        .options(
            selectinload(Incident.evidence),
            selectinload(Incident.entity_links).selectinload(IncidentEntity.entity),
        )
        .order_by(Incident.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(db.scalars(statement).all())


def get_incident(
    db: Session, organization_id: UUID, incident_id: UUID
) -> Incident | None:
    return db.scalar(
        select(Incident)
        .where(
            Incident.id == incident_id,
            Incident.organization_id == organization_id,
        )
        .options(
            selectinload(Incident.evidence),
            selectinload(Incident.entity_links).selectinload(IncidentEntity.entity),
        )
    )


def update_incident(
    db: Session,
    *,
    organization_id: UUID,
    actor_id: UUID,
    incident_id: UUID,
    payload: IncidentUpdate,
    hindsight: HindsightService,
) -> IncidentRead | None:
    incident = get_incident(db, organization_id, incident_id)
    if incident is None:
        return None
    changes = payload.model_dump(exclude_unset=True, exclude={"entities"})
    for field, value in changes.items():
        setattr(incident, field, value)
    if (
        "title" in changes
        or "description" in changes
        or "entities" in payload.model_fields_set
    ):
        supplied = (
            payload.entities
            if payload.entities is not None
            else _existing_supplied_entities(db, incident.id)
        )
        db.execute(
            delete(IncidentEntity).where(
                IncidentEntity.incident_id == incident.id
            )
        )
        extracted, supplied_keys = _merge_entity_mentions(
            incident.title, incident.description, supplied
        )
        _attach_entities(
            db, organization_id, incident.id, list(extracted.values()), supplied_keys
        )
    db.flush()
    retention = _queue_incident_memory(db, organization_id, incident)
    record_audit(
        db,
        organization_id=organization_id,
        actor_id=actor_id,
        action="incident.updated",
        resource_type="incident",
        resource_id=incident.id,
        details={"changed_fields": sorted(changes)},
    )
    db.commit()
    db.refresh(incident)

    retained = attempt_retention(db, organization_id, retention, hindsight)
    return IncidentRead.model_validate(incident).model_copy(
        update={"memory_status": "retained" if retained else retention.status}
    )


def _attach_entities(
    db: Session,
    organization_id: UUID,
    incident_id: UUID,
    entities: list[ExtractedEntity],
    supplied_keys: set[tuple[str, str]],
) -> None:
    linked_entity_ids: set[UUID] = set()
    for mention in entities:
        entity = db.scalar(
            select(Entity).where(
                Entity.organization_id == organization_id,
                Entity.entity_type == mention.entity_type,
                Entity.normalized_value == mention.normalized_value,
            )
        )
        if entity is None:
            entity = Entity(
                organization_id=organization_id,
                entity_type=mention.entity_type,
                entity_value=mention.value,
                normalized_value=mention.normalized_value,
            )
            db.add(entity)
            db.flush()
        if entity.id in linked_entity_ids:
            continue
        linked_entity_ids.add(entity.id)
        db.add(
            IncidentEntity(
                incident_id=incident_id,
                entity_id=entity.id,
                relationship_type=(
                    "investigator_supplied"
                    if (mention.entity_type, mention.normalized_value) in supplied_keys
                    else "extracted"
                ),
            )
        )


def _merge_entity_mentions(
    title: str,
    description: str,
    supplied: list[EntityInput] | list[ExtractedEntity] | None,
) -> tuple[dict[tuple[str, str], ExtractedEntity], set[tuple[str, str]]]:
    mentions = {
        (item.entity_type, item.normalized_value): item
        for item in extract_entities(f"{title}\n{description}")
    }
    supplied_keys = set()
    for item in supplied or []:
        normalized = normalize_entity(item.value)
        key = (item.entity_type, normalized)
        mentions[key] = ExtractedEntity(
            entity_type=item.entity_type,
            value=item.value.strip(),
            normalized_value=normalized,
        )
        supplied_keys.add(key)
    return mentions, supplied_keys


def _existing_supplied_entities(
    db: Session, incident_id: UUID
) -> list[ExtractedEntity]:
    entities = db.scalars(
        select(Entity)
        .join(IncidentEntity, IncidentEntity.entity_id == Entity.id)
        .where(
            IncidentEntity.incident_id == incident_id,
            IncidentEntity.relationship_type == "investigator_supplied",
        )
    ).all()
    return [
        ExtractedEntity(
            entity_type=item.entity_type,
            value=item.entity_value,
            normalized_value=item.normalized_value,
        )
        for item in entities
    ]


def _queue_incident_memory(
    db: Session, organization_id: UUID, incident: Incident
) -> MemoryRetention:
    entity_rows = db.scalars(
        select(Entity)
        .join(IncidentEntity, IncidentEntity.entity_id == Entity.id)
        .where(
            IncidentEntity.incident_id == incident.id,
            Entity.organization_id == organization_id,
        )
    ).all()
    evidence_rows = db.scalars(
        select(Evidence).where(Evidence.incident_id == incident.id)
    ).all()
    payload = {
        "incident_id": str(incident.id),
        "incident_type": incident.incident_type,
        "event_date": incident.occurred_at.isoformat() if incident.occurred_at else None,
        "title": incident.title,
        "unverified_allegations": [incident.description],
        "observed_evidence_references": [
            {
                "evidence_id": str(item.id),
                "evidence_type": item.evidence_type,
                "source_reference": item.source_reference,
                "content_hash": item.content_hash,
            }
            for item in evidence_rows
        ],
        "entities": [
            {"type": item.entity_type, "value": item.entity_value}
            for item in entity_rows
        ],
        "investigation_status": incident.status,
        "verification_status": "unverified",
    }
    document_id = f"incident-{incident.id}"
    retention = db.scalar(
        select(MemoryRetention).where(
            MemoryRetention.organization_id == organization_id,
            MemoryRetention.document_id == document_id,
        )
    )
    if retention is None:
        retention = MemoryRetention(
            organization_id=organization_id,
            document_id=document_id,
            content=json.dumps(payload, sort_keys=True),
            metadata_json={
                "incident_id": str(incident.id),
                "incident_type": incident.incident_type,
                "verification_status": "unverified",
                "source": "incident",
                **(
                    {"event_date": incident.occurred_at.isoformat()}
                    if incident.occurred_at is not None
                    else {}
                ),
            },
            status="pending",
        )
        db.add(retention)
    else:
        retention.content = json.dumps(payload, sort_keys=True)
        retention.status = "pending"
        retention.last_error = None
    db.flush()
    return retention


