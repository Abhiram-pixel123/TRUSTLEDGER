from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import AuthContext, get_auth_context
from app.core.config import get_settings
from app.core.security import create_access_token, verify_password
from app.database.connection import get_db
from app.database.models import User
from app.schemas.auth import LoginRequest, TokenResponse

router = APIRouter()


@router.post("/token", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.scalar(
        select(User).where(
            User.organization_id == payload.organization_id,
            User.email == payload.email.strip().casefold(),
        )
    )
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid organization, email, or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        token = create_access_token(user.id, user.organization_id)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured",
        ) from exc
    return TokenResponse(
        access_token=token,
        expires_in=get_settings().access_token_expire_minutes * 60,
    )


@router.get("/me")
def who_am_i(context: AuthContext = Depends(get_auth_context)) -> dict[str, str]:
    return {
        "user_id": str(context.user.id),
        "organization_id": str(context.organization.id),
        "email": context.user.email,
        "role": context.user.role,
    }
