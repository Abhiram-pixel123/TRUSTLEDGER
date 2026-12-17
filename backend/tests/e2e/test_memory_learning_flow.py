import os
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.api.dependencies import get_db
from app.core.config import Settings
from app.core.security import create_access_token
from app.database.base import Base
from app.database.models import Feedback, InvestigationFinding, MemoryRetention, User
from app.main import app
from app.services.hindsight_service import HindsightService
from app.services.memory_retention_service import attempt_retention
from app.services.organization_service import provision_organization

pytestmark = pytest.mark.e2e


@pytest.mark.skipif(
    os.getenv("TRUSTLEDGER_E2E_TESTS") != "1",
    reason="Set TRUSTLEDGER_E2E_TESTS=1 with disposable PostgreSQL and live Hindsight.",
)
def test_investigation_verification_is_recalled_for_related_incident():
    database_url = os.environ["TEST_DATABASE_URL"]
    engine = create_engine(database_url, pool_pre_ping=True)
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    hindsight = HindsightService()
    password = "Synthetic-e2e-password-731!"
    try:
        with session_factory() as db:
            organization = provision_organization(
                db,
                name=f"Synthetic E2E {uuid4().hex[:8]}",
                email=f"admin-{uuid4().hex}@example.test",
                password=password,
                hindsight=hindsight,
            )
            admin = db.query(User).filter_by(
                organization_id=organization.id, role="admin"
            ).one()
            org_id, user_id = organization.id, admin.id

        retry_marker = f"TL-RETRY-{uuid4().hex}"
        retry_document_id = f"incident-{uuid4()}"
        with session_factory() as db:
            retry_record = MemoryRetention(
                organization_id=org_id,
                document_id=retry_document_id,
                content=f"Synthetic retry record {retry_marker}",
                metadata_json={
                    "incident_id": retry_document_id,
                    "verification_status": "unverified",
                    "source": "e2e_retry_test",
                },
                status="pending",
            )
            db.add(retry_record)
            db.commit()
        unavailable_hindsight = HindsightService(
            Settings(
                hindsight_base_url="http://127.0.0.1:1",
                hindsight_timeout_seconds=0.1,
            )
        )
        try:
            with session_factory() as db:
                retry_record = db.scalar(
                    select(MemoryRetention).where(
                        MemoryRetention.organization_id == org_id,
                        MemoryRetention.document_id == retry_document_id,
                    )
                )
                assert retry_record is not None
                assert not attempt_retention(db, org_id, retry_record, unavailable_hindsight)
                assert retry_record.status == "failed"
                assert attempt_retention(db, org_id, retry_record, hindsight)
                assert attempt_retention(db, org_id, retry_record, hindsight)
                assert retry_record.status == "retained"
                assert retry_record.attempts == 3
        finally:
            unavailable_hindsight.close()
        retry_recall = hindsight.recall(
            bank_id=organization.hindsight_bank_id, query=retry_marker
        )
        assert any(
            item["document_id"] == retry_document_id for item in retry_recall
        )

        def override_db():
            with session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = override_db
        token = create_access_token(user_id, org_id)
        headers = {"Authorization": f"Bearer {token}"}
        with TestClient(app) as client:
            first = client.post(
                "/api/incidents/",
                headers=headers,
                json={
                    "title": "Synthetic supplier payment request",
                    "description": (
                        "A fictional supplier requested a remittance change from "
                        "ap-test-e2e@fictional.example."
                    ),
                    "entities": [
                        {
                            "entity_type": "vendor",
                            "value": "Synthetic E2E Supplier",
                        }
                    ],
                    "evidence": [
                        {
                            "evidence_type": "email",
                            "description": "Synthetic message for E2E test.",
                            "source_reference": "demo://e2e/email-1",
                        }
                    ],
                },
            )
            assert first.status_code == 201, first.text
            first_investigation = client.post(
                f"/api/investigations/{first.json()['id']}/run", headers=headers
            )
            assert first_investigation.status_code == 200, first_investigation.text
            findings = first_investigation.json()["findings"]
            assert findings, "Live reflection produced no finding to review"
            finding = findings[0]
            feedback = client.post(
                "/api/feedback/",
                headers=headers,
                json={
                    "investigation_id": first_investigation.json()["id"],
                    "finding_id": finding["id"],
                    "decision": "correct",
                    "correction": (
                        "Synthetic reviewer verified reference TL-E2E-731 against "
                        "the supplier master record."
                    ),
                    "idempotency_key": f"e2e-{uuid4()}",
                },
            )
            assert feedback.status_code == 201, feedback.text
            assert feedback.json()["memory_status"] == "retained"
            feedback_id = feedback.json()["id"]
            verified_correction = (
                "Synthetic reviewer verified reference TL-E2E-731 against "
                "the supplier master record."
            )
            with session_factory() as db:
                stored_feedback = db.get(Feedback, UUID(feedback_id))
                assert stored_feedback is not None
                assert stored_feedback.decision == "correct"
                retention = db.scalar(
                    select(MemoryRetention).where(
                        MemoryRetention.organization_id == org_id,
                        MemoryRetention.document_id == f"feedback-{feedback_id}",
                    )
                )
                assert retention is not None
                assert retention.status == "retained"

            recalled_feedback = client.get(
                "/api/memory/recall",
                params={"q": verified_correction},
                headers=headers,
            )
            assert recalled_feedback.status_code == 200, recalled_feedback.text
            assert any(
                item["document_id"] == f"feedback-{feedback_id}"
                and item["metadata"].get("verification_status") == "human_verified"
                for item in recalled_feedback.json()["memories"]
            )

            rejected_hypothesis = InvestigationFinding(
                investigation_id=UUID(first_investigation.json()["id"]),
                finding="Synthetic rejected hypothesis: a second supplier was involved.",
                classification="hypothesis",
                confidence="low",
                verification_status="unverified",
                evidence_ids=[],
            )
            with session_factory() as db:
                db.add(rejected_hypothesis)
                db.commit()
                db.refresh(rejected_hypothesis)
                rejected_finding_id = str(rejected_hypothesis.id)
            rejected_feedback = client.post(
                "/api/feedback/",
                headers=headers,
                json={
                    "investigation_id": first_investigation.json()["id"],
                    "finding_id": rejected_finding_id,
                    "decision": "reject",
                    "idempotency_key": f"e2e-reject-{uuid4()}",
                },
            )
            assert rejected_feedback.status_code == 201, rejected_feedback.text
            assert rejected_feedback.json()["memory_status"] == "retained"
            rejected_feedback_id = rejected_feedback.json()["id"]

            second = client.post(
                "/api/incidents/",
                headers=headers,
                json={
                    "title": "Synthetic related payment message",
                    "description": (
                        "A second fictional supplier request arrived from "
                        "ap-test-e2e@fictional.example with reference TL-E2E-731."
                    ),
                },
            )
            assert second.status_code == 201, second.text
            second_investigation = client.post(
                f"/api/investigations/{second.json()['id']}/run", headers=headers
            )
            assert second_investigation.status_code == 200, second_investigation.text
            report = second_investigation.json()["report"]
            assert second_investigation.json()["memory_used"] is True
            assert any(
                item["document_id"] == f"feedback-{feedback_id}"
                for item in report["historical_memories"]
            )
            assert any(
                item["document_id"] == f"feedback-{feedback_id}"
                for item in report["verified_facts"]
            )
            assert any(
                item["document_id"] == f"feedback-{rejected_feedback_id}"
                for item in report["rejected_historical_findings"]
            )
            assert all(
                item["document_id"] != f"feedback-{rejected_feedback_id}"
                for item in report["verified_facts"]
            )

            with session_factory() as db:
                other_org = provision_organization(
                    db,
                    name=f"Synthetic E2E isolation {uuid4().hex[:8]}",
                    email=f"isolation-{uuid4().hex}@example.test",
                    password=password,
                    hindsight=hindsight,
                )
                other_admin = db.query(User).filter_by(
                    organization_id=other_org.id, role="admin"
                ).one()
                other_org_id, other_user_id = other_org.id, other_admin.id
            other_headers = {
                "Authorization": f"Bearer {create_access_token(other_user_id, other_org_id)}"
            }
            other_recall = client.get(
                "/api/memory/recall",
                params={"q": "TL-E2E-731"},
                headers=other_headers,
            )
            assert other_recall.status_code == 200, other_recall.text
            assert all(
                item["document_id"] != f"feedback-{feedback_id}"
                for item in other_recall.json()["memories"]
            )
    finally:
        app.dependency_overrides.clear()
        hindsight.close()
        engine.dispose()
