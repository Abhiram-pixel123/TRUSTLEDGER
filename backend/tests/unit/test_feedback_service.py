import json
from unittest.mock import Mock

import pytest

from app.core.exceptions import IdempotencyConflict
from app.database.models import (
    Incident,
    Investigation,
    InvestigationFinding,
    MemoryRetention,
)
from app.schemas.feedback import FeedbackCreate
from app.services.feedback_service import create_feedback
from app.services.hindsight_service import HindsightService


def test_feedback_preserves_ai_finding_and_retains_human_correction(
    db_session, tenants
):
    organization, user, _, _ = tenants
    incident = Incident(
        organization_id=organization.id,
        title="Synthetic account change",
        description="Unverified supplier email",
        incident_type="vendor_payment_fraud",
    )
    db_session.add(incident)
    db_session.flush()
    investigation = Investigation(
        incident_id=incident.id,
        summary="Needs verification",
        risk_level="unknown",
        confidence="low",
        status="completed",
        memory_used=False,
        report={},
    )
    db_session.add(investigation)
    db_session.flush()
    finding = InvestigationFinding(
        investigation_id=investigation.id,
        finding="The sender domain may be unrelated to the supplier.",
        classification="hypothesis",
        confidence="low",
        verification_status="unverified",
        evidence_ids=[],
    )
    db_session.add(finding)
    db_session.commit()
    original_finding = finding.finding
    hindsight = Mock(spec=HindsightService)
    payload = FeedbackCreate(
        investigation_id=investigation.id,
        finding_id=finding.id,
        decision="correct",
        correction="The domain was verified as an approved supplier relay.",
        idempotency_key="feedback-request-001",
    )

    result = create_feedback(
        db_session,
        organization_id=organization.id,
        reviewer_id=user.id,
        payload=payload,
        hindsight=hindsight,
    )

    assert result is not None
    assert result.memory_status == "retained"
    assert finding.finding == original_finding
    assert finding.verification_status == "confirmed"
    retained = db_session.query(MemoryRetention).one()
    content = json.loads(retained.content)
    assert content["original_ai_finding"] == original_finding
    assert content["verified_correction"] == payload.correction
    assert content["knowledge_label"] == "human-verified correction"
    hindsight.retain.assert_called_once()


def test_feedback_idempotency_rejects_key_reuse_for_different_request(
    db_session, tenants
):
    organization, user, _, _ = tenants
    incident = Incident(
        organization_id=organization.id,
        title="Synthetic account change",
        description="Unverified supplier email",
        incident_type="vendor_payment_fraud",
    )
    db_session.add(incident)
    db_session.flush()
    investigation = Investigation(
        incident_id=incident.id,
        summary="Needs verification",
        risk_level="unknown",
        confidence="low",
        status="completed",
        memory_used=False,
        report={},
    )
    db_session.add(investigation)
    db_session.flush()
    finding = InvestigationFinding(
        investigation_id=investigation.id,
        finding="A hypothesis",
        classification="hypothesis",
        confidence="low",
        verification_status="unverified",
        evidence_ids=[],
    )
    db_session.add(finding)
    db_session.commit()
    hindsight = Mock(spec=HindsightService)
    base = {
        "investigation_id": investigation.id,
        "finding_id": finding.id,
        "decision": "confirm",
        "idempotency_key": "same-request-key",
    }
    create_feedback(
        db_session,
        organization_id=organization.id,
        reviewer_id=user.id,
        payload=FeedbackCreate(**base),
        hindsight=hindsight,
    )

    with pytest.raises(IdempotencyConflict):
        create_feedback(
            db_session,
            organization_id=organization.id,
            reviewer_id=user.id,
            payload=FeedbackCreate(
                **{**base, "decision": "reject"}
            ),
            hindsight=hindsight,
        )
