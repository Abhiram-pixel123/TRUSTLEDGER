import pytest
from pydantic import ValidationError

from app.schemas.feedback import FeedbackCreate


def test_feedback_requires_one_target_and_correction_for_correct_decision():
    with pytest.raises(ValidationError):
        FeedbackCreate(
            investigation_id="4ec6f8d2-8e10-4271-8154-1e1ea3d96824",
            decision="correct",
            idempotency_key="test-key-001",
        )
    with pytest.raises(ValidationError):
        FeedbackCreate(
            investigation_id="4ec6f8d2-8e10-4271-8154-1e1ea3d96824",
            finding_id="1522eb49-13f1-46e9-a49c-1d6ef441c74a",
            decision="correct",
            idempotency_key="test-key-002",
        )
