from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.dependencies import AuthContext, get_auth_context, get_hindsight_service
from app.core.exceptions import HindsightUnavailable
from app.database.connection import get_db
from app.database.models import AuditLog, Organization
from app.schemas.memory import (
    MemoryRecallResponse,
    MemoryRetainRequest,
    MemoryStatusResponse,
)
from app.services.hindsight_service import HindsightService
from app.services.memory_retention_service import (
    attempt_retention,
    get_retention_for_resource,
)

router = APIRouter()


@router.get("/status", response_model=MemoryStatusResponse)
def memory_status(
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> MemoryStatusResponse:
    organization = db.get(Organization, context.organization.id)
    if organization is None:
        raise RuntimeError("Authenticated organization is missing")

    db.commit()
    result = hindsight.check_status()

    if organization.hindsight_status != "ready":
        try:
            hindsight.ensure_bank(
                organization.hindsight_bank_id,
                organization.name,
            )
        except HindsightUnavailable:
            organization.hindsight_status = "unavailable"
        else:
            organization.hindsight_status = "ready"
        db.commit()

    return MemoryStatusResponse(
        status=result["status"],
        api_version=result.get("api_version"),
        bank_status=organization.hindsight_status,
    )


@router.get("/recall", response_model=MemoryRecallResponse)
def recall(
    q: str = Query(min_length=3, max_length=1000),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> MemoryRecallResponse:
    memories = hindsight.recall(
        bank_id=context.organization.hindsight_bank_id,
        query=q,
    )
    return MemoryRecallResponse(query=q, memories=memories)


@router.post("/retain", response_model=MemoryStatusResponse)
def retry_retention(
    payload: MemoryRetainRequest,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> MemoryStatusResponse:
    resource_type = "incident" if payload.incident_id is not None else "feedback"
    resource_id = payload.incident_id or payload.feedback_id
    assert resource_id is not None
    retention = get_retention_for_resource(
        db,
        context.organization.id,
        resource_type=resource_type,
        resource_id=resource_id,
    )
    if retention is None:
        raise HTTPException(status_code=404, detail="Memory retention record not found")
    retained = attempt_retention(db, context.organization.id, retention, hindsight)
    db.add(
        AuditLog(
            organization_id=context.organization.id,
            actor_id=context.user.id,
            action="memory.retention_retried",
            resource_type=resource_type,
            resource_id=str(resource_id),
            details={"result": "retained" if retained else "failed"},
        )
    )
    db.commit()
    if not retained:
        raise HTTPException(
            status_code=503,
            detail="Memory retention is still unavailable; retry later",
        )
    return MemoryStatusResponse(status="retained")
