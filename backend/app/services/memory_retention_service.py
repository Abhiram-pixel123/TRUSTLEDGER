import logging
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import HindsightUnavailable
from app.database.models import MemoryRetention, Organization
from app.services.hindsight_service import HindsightService

logger = logging.getLogger("trustledger.memory")


def attempt_retention(
    db: Session,
    organization_id: UUID,
    retention: MemoryRetention,
    hindsight: HindsightService,
) -> bool:
    organization = db.get(Organization, organization_id)
    if organization is None:
        raise RuntimeError("Memory retention organization is missing")
    retention.attempts += 1
    try:
        hindsight.retain(
            bank_id=organization.hindsight_bank_id,
            content=retention.content,
            document_id=retention.document_id,
            metadata={key: str(value) for key, value in retention.metadata_json.items()},
            timestamp=str(
                retention.metadata_json.get("event_date")
                or retention.created_at.isoformat()
            ),
        )
    except HindsightUnavailable:
        retention.status = "failed"
        retention.last_error = "Hindsight retention failed; retry is available"
        logger.warning(
            "Hindsight memory retention failed",
            extra={"organization_id": str(organization_id)},
        )
        db.commit()
        return False
    retention.status = "retained"
    retention.last_error = None
    db.commit()
    return True


def get_retention_for_resource(
    db: Session,
    organization_id: UUID,
    *,
    resource_type: str,
    resource_id: UUID,
) -> MemoryRetention | None:
    return db.scalar(
        select(MemoryRetention).where(
            MemoryRetention.organization_id == organization_id,
            MemoryRetention.document_id == f"{resource_type}-{resource_id}",
        )
    )
