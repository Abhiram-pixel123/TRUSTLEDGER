from dataclasses import dataclass
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.connection import get_db
from app.database.models import Organization, User
from app.services.hindsight_service import HindsightService

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthContext:
    user: User
    organization: Organization


def get_hindsight_service(request: Request) -> HindsightService:
    return request.app.state.hindsight_service


def get_auth_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthContext:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Valid bearer authentication is required",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    try:
        user_id, organization_id = decode_access_token(credentials.credentials)
    except (jwt.InvalidTokenError, KeyError, ValueError, RuntimeError) as exc:
        if isinstance(exc, RuntimeError):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Authentication is not configured",
            ) from exc
        raise unauthorized from exc
    user = db.scalar(
        select(User).where(
            User.id == user_id, User.organization_id == organization_id
        )
    )
    organization = db.get(Organization, organization_id)
    if user is None or organization is None:
        raise unauthorized
    return AuthContext(user=user, organization=organization)


def require_organization_id(
    context: AuthContext = Depends(get_auth_context),
) -> UUID:
    return context.organization.id
