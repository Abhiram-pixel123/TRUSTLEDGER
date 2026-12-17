from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class FeedbackCreate(BaseModel):
    investigation_id: UUID
    finding_id: UUID | None = None
    relationship_id: UUID | None = None
    decision: Literal["confirm", "reject", "correct"]
    correction: str | None = Field(default=None, max_length=4000)
    idempotency_key: str = Field(min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_target_and_correction(self):
        if (self.finding_id is None) == (self.relationship_id is None):
            raise ValueError("Provide exactly one finding_id or relationship_id")
        if self.decision == "correct" and not self.correction:
            raise ValueError("correction is required when decision is 'correct'")
        if self.decision != "correct" and self.correction:
            raise ValueError("correction is only valid when decision is 'correct'")
        return self


class FeedbackRead(BaseModel):
    id: UUID
    investigation_id: UUID
    finding_id: UUID | None
    relationship_id: UUID | None
    reviewer_id: UUID
    decision: str
    correction: str | None
    created_at: datetime
    memory_status: Literal["pending", "retained", "failed"] = "pending"

    model_config = ConfigDict(from_attributes=True)
