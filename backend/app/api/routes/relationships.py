from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import AuthContext, get_auth_context
from app.database.connection import get_db
from app.database.models import Incident, IncidentRelationship
from app.schemas.relationship import RelationshipRead

router = APIRouter()


@router.get("/incidents/{incident_id}/relationships", response_model=list[RelationshipRead])
def list_relationships(
    incident_id: UUID,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
) -> list[IncidentRelationship]:
    incident_exists = db.scalar(
        select(Incident.id).where(
            Incident.id == incident_id,
            Incident.organization_id == context.organization.id,
        )
    )
    if incident_exists is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return list(
        db.scalars(
            select(IncidentRelationship)
            .join(
                Incident,
                Incident.id == IncidentRelationship.source_incident_id,
            )
            .where(
                Incident.organization_id == context.organization.id,
                (
                    (IncidentRelationship.source_incident_id == incident_id)
                    | (IncidentRelationship.target_incident_id == incident_id)
                ),
            )
            .order_by(IncidentRelationship.created_at.desc())
        ).all()
    )
