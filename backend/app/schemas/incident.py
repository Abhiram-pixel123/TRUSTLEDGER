from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class EvidenceInput(BaseModel):
    evidence_type: Literal["email", "invoice", "payment_record", "note", "other"]
    description: str = Field(min_length=1, max_length=10_000)
    source_reference: str | None = Field(default=None, max_length=1000)


class EntityInput(BaseModel):
    entity_type: Literal["vendor", "email", "invoice_id", "vendor_id", "domain"]
    value: str = Field(min_length=1, max_length=320)


class IncidentCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=20_000)
    incident_type: str = Field(default="vendor_payment_fraud", min_length=1, max_length=64)
    occurred_at: datetime | None = None
    severity: Literal["low", "medium", "high", "critical"] = "medium"
    evidence: list[EvidenceInput] = Field(default_factory=list, max_length=50)
    entities: list[EntityInput] = Field(default_factory=list, max_length=100)


class IncidentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1, max_length=20_000)
    incident_type: str | None = Field(default=None, min_length=1, max_length=64)
    occurred_at: datetime | None = None
    severity: Literal["low", "medium", "high", "critical"] | None = None
    status: Literal["open", "investigating", "closed"] | None = None
    entities: list[EntityInput] | None = Field(default=None, max_length=100)


class EvidenceRead(BaseModel):
    id: UUID
    evidence_type: str
    description: str
    source_reference: str | None
    content_hash: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EntityRead(BaseModel):
    id: UUID
    entity_type: str
    entity_value: str

    model_config = ConfigDict(from_attributes=True)


class IncidentRead(BaseModel):
    id: UUID
    title: str
    description: str
    incident_type: str
    occurred_at: datetime | None
    severity: str
    status: str
    created_at: datetime
    updated_at: datetime
    evidence: list[EvidenceRead] = Field(default_factory=list)
    entities: list[EntityRead] = Field(default_factory=list)
    memory_status: Literal["not_requested", "pending", "retained", "failed"] = (
        "not_requested"
    )

    model_config = ConfigDict(from_attributes=True)
