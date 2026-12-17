from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.models import Entity, Incident, IncidentEntity


def find_related_incidents(
    db: Session, organization_id: UUID, incident: Incident
) -> list[dict[str, Any]]:
    source_entity_ids = list(
        db.scalars(
            select(IncidentEntity.entity_id).where(
                IncidentEntity.incident_id == incident.id
            )
        ).all()
    )
    if not source_entity_ids:
        return []

    rows = db.execute(
        select(Incident, Entity)
        .join(IncidentEntity, IncidentEntity.incident_id == Incident.id)
        .join(Entity, Entity.id == IncidentEntity.entity_id)
        .where(
            Incident.organization_id == organization_id,
            Incident.id != incident.id,
            IncidentEntity.entity_id.in_(source_entity_ids),
            Entity.organization_id == organization_id,
        )
        .order_by(Incident.created_at.desc())
    ).all()

    grouped: dict[UUID, dict[str, Any]] = {}
    for related_incident, entity in rows:
        candidate = grouped.setdefault(
            related_incident.id,
            {
                "incident_id": related_incident.id,
                "title": related_incident.title,
                "shared_entities": {},
            },
        )
        candidate["shared_entities"][str(entity.id)] = {
            "entity_id": str(entity.id),
            "entity_type": entity.entity_type,
            "entity_value": entity.entity_value,
        }
    results = []
    for candidate in grouped.values():
        candidate["shared_entities"] = list(candidate["shared_entities"].values())
        results.append(candidate)
    return results[:10]
