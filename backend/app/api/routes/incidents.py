from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import AuthContext, get_auth_context, get_hindsight_service
from app.database.connection import get_db
from app.database.models import Incident
from app.schemas.incident import IncidentCreate, IncidentRead, IncidentUpdate
from app.services.hindsight_service import HindsightService
from app.services.incident_service import (
    create_incident,
    get_incident,
    list_incidents,
    update_incident,
)

router = APIRouter()


@router.post("/", response_model=IncidentRead, status_code=status.HTTP_201_CREATED)
def create(
    payload: IncidentCreate,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> IncidentRead:
    return create_incident(
        db,
        organization_id=context.organization.id,
        actor_id=context.user.id,
        payload=payload,
        hindsight=hindsight,
    )


@router.get("/", response_model=list[IncidentRead])
def list_all(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
) -> list[Incident]:
    return list_incidents(
        db, context.organization.id, offset=offset, limit=limit
    )


@router.get("/{incident_id}", response_model=IncidentRead)
def get_one(
    incident_id: UUID,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
) -> Incident:
    incident = get_incident(db, context.organization.id, incident_id)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident


@router.patch("/{incident_id}", response_model=IncidentRead)
def update(
    incident_id: UUID,
    payload: IncidentUpdate,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> IncidentRead:
    incident = update_incident(
        db,
        organization_id=context.organization.id,
        actor_id=context.user.id,
        incident_id=incident_id,
        payload=payload,
        hindsight=hindsight,
    )
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident
