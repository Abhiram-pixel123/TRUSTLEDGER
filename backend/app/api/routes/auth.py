from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import (
    AuthContext,
    get_auth_context,
    get_hindsight_service,
)
from app.core.config import get_settings
from app.core.exceptions import HindsightUnavailable
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from app.database.connection import get_db
from app.database.models import AuditLog, Organization, User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.services.hindsight_service import HindsightService

router = APIRouter()

DEMO_ORG_NAME = "TrustLedger Demo Organization"
DEMO_EMAIL = "demo@trustledger.local"
DEMO_PASSWORD = "TrustLedgerDemo2026!"


def _issue_token(user: User) -> TokenResponse:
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


def _create_tenant_and_user(
    db: Session,
    *,
    organization_name: str,
    email: str,
    password: str,
    hindsight: HindsightService,
) -> User:
    organization_id = uuid4()
    organization = Organization(
        id=organization_id,
        name=organization_name.strip(),
        hindsight_bank_id=f"trustledger_org_{organization_id.hex}",
        hindsight_status="pending",
    )
    user = User(
        organization_id=organization_id,
        email=email,
        hashed_password=hash_password(password),
        role="admin",
    )
    db.add_all([organization, user])
    db.flush()
    db.add(
        AuditLog(
            organization_id=organization_id,
            actor_id=user.id,
            action="organization.created",
            resource_type="organization",
            resource_id=str(organization_id),
            details={"initial_admin": email},
        )
    )
    db.commit()
    db.refresh(organization)
    db.refresh(user)

    try:
        hindsight.ensure_bank(organization.hindsight_bank_id, organization.name)
        organization.hindsight_status = "ready"
    except HindsightUnavailable:
        organization.hindsight_status = "unavailable"
    db.commit()
    return user


@router.post("/token", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = payload.email.strip().casefold()
    query = select(User).where(User.email == normalized_email)
    if payload.organization_id is not None:
        query = query.where(User.organization_id == payload.organization_id)
    user = db.scalar(query)
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid organization, email, or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return _issue_token(user)


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> TokenResponse:
    normalized_email = payload.email.strip().casefold()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that email already exists",
        )
    user = _create_tenant_and_user(
        db,
        organization_name=payload.organization_name,
        email=normalized_email,
        password=payload.password,
        hindsight=hindsight,
    )
    return _issue_token(user)


@router.post("/demo", response_model=TokenResponse)
def demo_login(
    db: Session = Depends(get_db),
    hindsight: HindsightService = Depends(get_hindsight_service),
) -> TokenResponse:
    if get_settings().environment.strip().casefold() != "development":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found",
        )

    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        try:
            user = _create_tenant_and_user(
                db,
                organization_name=DEMO_ORG_NAME,
                email=DEMO_EMAIL,
                password=DEMO_PASSWORD,
                hindsight=hindsight,
            )
        except IntegrityError:
            db.rollback()
            user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
            if user is None:
                raise
            if not verify_password(DEMO_PASSWORD, user.hashed_password):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Demo account credentials mismatch",
                )
    elif not verify_password(DEMO_PASSWORD, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Demo account credentials mismatch",
        )
    return _issue_token(user)


@router.get("/me")
def who_am_i(context: AuthContext = Depends(get_auth_context)) -> dict[str, str]:
    return {
        "user_id": str(context.user.id),
        "organization_id": str(context.organization.id),
        "email": context.user.email,
        "role": context.user.role,
    }
