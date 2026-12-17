from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import AuthContext, get_auth_context, get_hindsight_service
from app.database.connection import get_db
from app.database.models import Investigation
from app.schemas.investigation import InvestigationRead
from app.services.hindsight_service import HindsightService
from app.services.investigation_service import (
    create_investigation,
    get_investigation,
)

router = APIRouter()


@router.post("/{incident_id}/run", response_model=InvestigationRead)
def run(
    incident_id: UUID,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> Investigation:
    investigation = create_investigation(
        db,
        organization_id=context.organization.id,
        actor_id=context.user.id,
        incident_id=incident_id,
        hindsight=hindsight,
    )
    if investigation is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return investigation


@router.get("/{investigation_id}", response_model=InvestigationRead)
def get_one(
    investigation_id: UUID,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
) -> Investigation:
    investigation = get_investigation(
        db, context.organization.id, investigation_id
    )
    if investigation is None:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return investigation


@router.get("/{investigation_id}/report")
def get_report(
    investigation_id: UUID,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
) -> dict:
    investigation = get_investigation(
        db, context.organization.id, investigation_id
    )
    if investigation is None:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return investigation.report
