from uuid import UUID
from typing import Any

from pydantic import BaseModel, Field, model_validator


class MemoryRecallResponse(BaseModel):
    query: str
    memories: list[dict[str, Any]]


class MemoryRetainRequest(BaseModel):
    incident_id: UUID | None = None
    feedback_id: UUID | None = None

    @model_validator(mode="after")
    def require_one_resource(self):
        if (self.incident_id is None) == (self.feedback_id is None):
            raise ValueError("Provide exactly one incident_id or feedback_id")
        return self


class MemoryStatusResponse(BaseModel):
    status: str
    api_version: str | None = None
    bank_status: str = "unknown"


class MemoryQuery(BaseModel):
    q: str = Field(min_length=3, max_length=1000)
