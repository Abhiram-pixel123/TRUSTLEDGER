import os
from uuid import uuid4

import pytest

from app.core.config import Settings
from app.schemas.investigation import InvestigationAnalysis
from app.services.hindsight_service import HindsightService

pytestmark = pytest.mark.integration


@pytest.mark.skipif(
    os.getenv("HINDSIGHT_INTEGRATION_TESTS") != "1",
    reason="Set HINDSIGHT_INTEGRATION_TESTS=1 to run against a live Hindsight server.",
)
def test_real_hindsight_retain_recall_reflect_and_verified_learning():
    settings = Settings(
        hindsight_base_url=os.getenv("HINDSIGHT_BASE_URL", "http://localhost:8888"),
        hindsight_api_key=os.getenv("HINDSIGHT_API_KEY") or None,
    )
    service = HindsightService(settings)
    bank_id = f"trustledger_test_{uuid4().hex}"
    other_bank_id = f"trustledger_test_{uuid4().hex}"
    incident_document_id = f"incident-{uuid4()}"
    feedback_document_id = f"feedback-{uuid4()}"
    rejected_document_id = f"feedback-{uuid4()}"
    isolation_marker = f"TL-ISOLATION-{uuid4().hex}"
    verified_correction = f"Verified synthetic supplier reference {uuid4().hex}"
    try:
        service.ensure_bank(bank_id, "Synthetic integration test")
        service.ensure_bank(other_bank_id, "Synthetic isolation test")
        incident_content = (
            f"Synthetic unverified incident: {isolation_marker}; supplier mailbox "
            "ap-test-731@fictional.example sent an unusual remittance request."
        )
        retained = service.retain(
            bank_id=bank_id,
            content=incident_content,
            document_id=incident_document_id,
            metadata={
                "incident_id": incident_document_id,
                "verification_status": "unverified",
                "source": "integration_test",
            },
        )
        assert retained.success is True
        retried = service.retain(
            bank_id=bank_id,
            content=incident_content,
            document_id=incident_document_id,
            metadata={
                "incident_id": incident_document_id,
                "verification_status": "unverified",
                "source": "integration_test",
            },
        )
        assert retried.success is True
        initial = service.recall(
            bank_id=bank_id,
            query=f"{isolation_marker} unusual remittance request from the test mailbox",
        )
        assert any(item["document_id"] == incident_document_id for item in initial)

        reflection, structured, reflection_sources = service.reflect(
            bank_id=bank_id,
            query=(
                "The memory is synthetic and unverified. Summarize it without "
                "declaring fraud or treating suspicion as proof."
            ),
            response_schema=InvestigationAnalysis.model_json_schema(),
        )
        assert reflection
        assert structured is not None
        assert any(
            item["document_id"] == incident_document_id
            for item in reflection_sources
        )
        InvestigationAnalysis.model_validate(structured)

        verified = service.retain(
            bank_id=bank_id,
            content=f"Synthetic investigator confirmed: {verified_correction}",
            document_id=feedback_document_id,
            metadata={
                "feedback_id": feedback_document_id,
                "verification_status": "human_verified",
                "source": "integration_test_feedback",
            },
        )
        assert verified.success is True
        later = service.recall(
            bank_id=bank_id, query=verified_correction
        )
        verified_memory = next(
            item for item in later
            if item["document_id"] == feedback_document_id
        )
        assert (
            verified_memory["metadata"].get("verification_status")
            == "human_verified"
        )

        rejected = service.retain(
            bank_id=bank_id,
            content="Synthetic investigator rejected a suspected remittance link.",
            document_id=rejected_document_id,
            metadata={
                "feedback_id": rejected_document_id,
                "verification_status": "rejected",
                "source": "integration_test_feedback",
            },
        )
        assert rejected.success is True
        rejected_recall = service.recall(
            bank_id=bank_id, query="rejected suspected remittance link"
        )
        rejected_memory = next(
            item for item in rejected_recall
            if item["document_id"] == rejected_document_id
        )
        assert rejected_memory["metadata"].get("verification_status") == "rejected"

        isolated = service.recall(bank_id=other_bank_id, query=isolation_marker)
        assert all(item["document_id"] != incident_document_id for item in isolated)
        assert all(isolation_marker not in item["text"] for item in isolated)
    finally:
        service.close()
