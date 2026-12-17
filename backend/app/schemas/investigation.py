from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

Confidence = Literal["low", "medium", "high"]
RiskLevel = Literal["low", "medium", "high", "unknown"]


class InvestigationAnalysis(BaseModel):
    summary: str = Field(max_length=4000)
    risk_level: RiskLevel
    confidence: Confidence
    observations: list["FindingDraft"] = Field(default_factory=list, max_length=30)
    hypotheses: list["FindingDraft"] = Field(default_factory=list, max_length=30)
    missing_information: list[str] = Field(default_factory=list, max_length=30)
    recommended_verification_steps: list[str] = Field(
        default_factory=list, max_length=30
    )

    @field_validator("observations", "hypotheses", mode="before")
    @classmethod
    def normalize_string_findings(cls, value: object) -> object:
        if not isinstance(value, list):
            return value
        return [
            {"finding": item, "evidence_ids": []} if isinstance(item, str) else item
            for item in value
        ]


class FindingDraft(BaseModel):
    finding: str = Field(min_length=1, max_length=2000)
    evidence_ids: list[UUID] = Field(default_factory=list, max_length=30)


class InvestigationRead(BaseModel):
    id: UUID
    incident_id: UUID
    summary: str
    risk_level: str
    confidence: str
    status: str
    memory_used: bool
    report: dict
    created_at: datetime
    findings: list["FindingRead"] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class FindingRead(BaseModel):
    id: UUID
    investigation_id: UUID
    finding: str
    classification: str
    confidence: str
    verification_status: str
    evidence_ids: list[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


InvestigationAnalysis.model_rebuild()
InvestigationRead.model_rebuild()
