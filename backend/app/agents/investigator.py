from sqlalchemy.orm import Session

from app.database.models import Investigation
from app.services.investigation_service import create_investigation


class Investigator:
    """Coordinates the current evidence-based investigation workflow."""

    def investigate(self, db: Session, incident_id: int) -> Investigation | None:
        return create_investigation(db, incident_id)
