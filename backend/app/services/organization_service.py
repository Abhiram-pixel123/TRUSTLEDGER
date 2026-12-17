import logging
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import HindsightUnavailable
from app.core.security import hash_password, verify_password
from app.database.models import AuditLog, Organization, User
from app.services.hindsight_service import HindsightService

logger = logging.getLogger("trustledger.organizations")


def provision_organization(
    db: Session,
    *,
    name: str,
    email: str,
    password: str,
    hindsight: HindsightService,
) -> Organization:
    normalized_email = email.strip().casefold()
    existing_user = db.scalar(select(User).where(User.email == normalized_email))
    if existing_user is not None:
        if not verify_password(password, existing_user.hashed_password):
            raise ValueError("An account already exists for that email")
        organization = db.get(Organization, existing_user.organization_id)
        if organization is None:
            raise RuntimeError("Existing user has no organization")
    else:
        organization_id = uuid4()
        organization = Organization(
            id=organization_id,
            name=name.strip(),
            hindsight_bank_id=f"trustledger_org_{organization_id.hex}",
            hindsight_status="pending",
        )
        user = User(
            organization_id=organization_id,
            email=normalized_email,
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
                details={"initial_admin": normalized_email},
            )
        )
        db.commit()
        db.refresh(organization)

    try:
        hindsight.ensure_bank(organization.hindsight_bank_id, organization.name)
    except HindsightUnavailable:
        organization.hindsight_status = "unavailable"
        db.commit()
        logger.warning(
            "Hindsight bank provisioning failed",
            extra={"organization_id": str(organization.id)},
        )
        raise
    organization.hindsight_status = "ready"
    db.commit()
    db.refresh(organization)
    return organization
