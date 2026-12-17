from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.investigation import InvestigationAnalysis
from app.services.report_service import build_report


def test_investigation_analysis_accepts_qualitative_assessment_and_citations():
    evidence_id = uuid4()
    report = InvestigationAnalysis.model_validate(
        {
            "summary": "A payment instruction differs from the vendor record.",
            "risk_level": "medium",
            "confidence": "low",
            "observations": [
                {"finding": "The remittance name differs.", "evidence_ids": [str(evidence_id)]}
            ],
            "hypotheses": [],
            "missing_information": ["Independent supplier confirmation"],
            "recommended_verification_steps": ["Call the supplier using the known number"],
        }
    )

    assert report.observations[0].evidence_ids == [evidence_id]


def test_investigation_analysis_normalizes_string_findings_without_citations():
    analysis = InvestigationAnalysis.model_validate(
        {
            "summary": "A synthetic incident was assessed.",
            "risk_level": "unknown",
            "confidence": "low",
            "observations": ["An unusual remittance request was reported."],
            "hypotheses": ["The request may be related to a prior incident."],
        }
    )

    assert analysis.observations[0].finding == "An unusual remittance request was reported."
    assert analysis.observations[0].evidence_ids == []
    assert analysis.hypotheses[0].finding == "The request may be related to a prior incident."
    assert analysis.hypotheses[0].evidence_ids == []


def test_investigation_analysis_rejects_numeric_confidence_scores():
    with pytest.raises(ValidationError):
        InvestigationAnalysis.model_validate(
            {"summary": "x", "risk_level": "high", "confidence": 0.99}
        )


def test_report_distinguishes_verified_and_rejected_historical_memories():
    analysis = InvestigationAnalysis(
        summary="Historical context found",
        risk_level="unknown",
        confidence="low",
    )
    report = build_report(
        [],
        analysis,
        [
            {
                "memory_id": "memory-1",
                "text": "Verified finding",
                "metadata": {"verification_status": "human_verified"},
            },
            {
                "memory_id": "memory-2",
                "text": "Rejected hypothesis",
                "metadata": {"verification_status": "rejected"},
            },
        ],
        [],
        reflection=None,
        reflection_sources=[],
        degraded_reason=None,
    )

    assert [item["memory_id"] for item in report["verified_facts"]] == ["memory-1"]
    assert [
        item["memory_id"] for item in report["rejected_historical_findings"]
    ] == ["memory-2"]
