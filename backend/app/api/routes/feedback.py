from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import AuthContext, get_auth_context, get_hindsight_service
from app.core.exceptions import IdempotencyConflict
from app.database.connection import get_db
from app.schemas.feedback import FeedbackCreate, FeedbackRead
from app.services.feedback_service import create_feedback, list_feedback
from app.services.hindsight_service import HindsightService

router = APIRouter()


@router.post("/", response_model=FeedbackRead, status_code=status.HTTP_201_CREATED)
def submit(
    payload: FeedbackCreate,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> FeedbackRead:
    try:
        feedback = create_feedback(
            db,
            organization_id=context.organization.id,
            reviewer_id=context.user.id,
            payload=payload,
            hindsight=hindsight,
        )
    except IdempotencyConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if feedback is None:
        raise HTTPException(status_code=404, detail="Investigation target not found")
    return feedback


@router.get("/{investigation_id}", response_model=list[FeedbackRead])
def get_for_investigation(
    investigation_id: UUID,
    db: Session = Depends(get_db),
    context: AuthContext = Depends(get_auth_context),
) -> list[FeedbackRead]:
    items = list_feedback(db, context.organization.id, investigation_id)
    if items is None:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return items
