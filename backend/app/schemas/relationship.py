from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class RelationshipRead(BaseModel):
    id: UUID
    source_incident_id: UUID
    target_incident_id: UUID
    relationship_type: str
    explanation: str
    supporting_evidence: list[dict[str, Any]]
    verification_status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
