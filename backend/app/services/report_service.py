from typing import Any

from app.database.models import Evidence, Incident
from app.schemas.investigation import InvestigationAnalysis


def fallback_analysis(incident: Incident) -> InvestigationAnalysis:
    return InvestigationAnalysis(
        summary=f"Investigation record created for: {incident.title}",
        risk_level="unknown",
        confidence="low",
        observations=[],
        hypotheses=[],
        missing_information=[
            "Historical memory analysis was unavailable for this investigation."
        ],
        recommended_verification_steps=[
            "Retry the investigation after Hindsight connectivity is restored."
        ],
    )


def build_report(
    evidence: list[Evidence],
    analysis: InvestigationAnalysis,
    memories: list[dict[str, Any]],
    related_incidents: list[dict[str, Any]],
    *,
    reflection: str | None,
    reflection_sources: list[dict[str, Any]],
    degraded_reason: str | None,
) -> dict[str, Any]:
    verified_memories = [
        item
        for item in memories
        if item.get("metadata", {}).get("verification_status")
        in {"human_verified", "confirmed"}
    ]
    rejected_memories = [
        item
        for item in memories
        if item.get("metadata", {}).get("verification_status") == "rejected"
    ]
    return {
        "incident_summary": analysis.summary,
        "risk_assessment": {
            "risk_level": analysis.risk_level,
            "confidence": analysis.confidence,
            "calibration_note": "Qualitative assessment, not a calibrated probability.",
        },
        "supporting_evidence": [
            {
                "evidence_id": str(item.id),
                "evidence_type": item.evidence_type,
                "description": item.description,
                "source_reference": item.source_reference,
                "content_hash": item.content_hash,
            }
            for item in evidence
        ],
        "historical_memories": memories,
        "related_incidents": related_incidents,
        "verified_facts": verified_memories,
        "rejected_historical_findings": rejected_memories,
        "observations": [
            {"finding": item.finding, "evidence_ids": [str(i) for i in item.evidence_ids]}
            for item in analysis.observations
        ],
        "unverified_hypotheses": [
            {"finding": item.finding, "evidence_ids": [str(i) for i in item.evidence_ids]}
            for item in analysis.hypotheses
        ],
        "missing_information": analysis.missing_information,
        "recommended_verification_steps": analysis.recommended_verification_steps,
        "hindsight_reflection": reflection,
        "reflection_sources": reflection_sources,
        "degraded_reason": degraded_reason,
    }
