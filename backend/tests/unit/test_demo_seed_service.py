import json
from pathlib import Path
from unittest.mock import Mock

import pytest
from sqlalchemy import func, select

from app.database.models import (
    AuditLog,
    Entity,
    Evidence,
    Incident,
    IncidentEntity,
    MemoryRetention,
    Organization,
    User,
)
from app.services.demo_seed_service import seed_demo_incidents
from app.services.hindsight_service import HindsightService


def _demo_records():
    root = Path(__file__).resolve().parents[3]
    return json.loads((root / "sample_data" / "demo_incidents.json").read_text())


def test_packaged_seed_data_matches_original_sample():
    root = Path(__file__).resolve().parents[3]
    original = json.loads((root / "sample_data" / "demo_incidents.json").read_text())
    packaged = json.loads(
        (root / "backend" / "app" / "data" / "demo_incidents.json").read_text()
    )

    assert packaged == original


def _demo_tenant(db_session):
    organization = Organization(
        name="TrustLedger Demo Organization",
        hindsight_bank_id="trustledger_demo_seed_test",
        hindsight_status="ready",
    )
    other_organization = Organization(
        name="Unrelated Organization",
        hindsight_bank_id="trustledger_other_seed_test",
        hindsight_status="ready",
    )
    db_session.add_all([organization, other_organization])
    db_session.flush()
    demo_user = User(
        organization_id=organization.id,
        email="demo@trustledger.local",
        hashed_password="unused-test-hash",
        role="admin",
    )
    other_user = User(
        organization_id=other_organization.id,
        email="other@example.test",
        hashed_password="unused-test-hash",
        role="admin",
    )
    db_session.add_all([demo_user, other_user])
    db_session.commit()
    return organization, other_organization, demo_user, other_user


def test_demo_seed_is_idempotent_and_only_writes_to_demo_tenant(db_session):
    demo_org, other_org, _, other_user = _demo_tenant(db_session)
    unrelated_incident = Incident(
        organization_id=other_org.id,
        title="Unrelated tenant incident",
        description="Must remain unchanged.",
        incident_type="vendor_payment_fraud",
    )
    db_session.add(unrelated_incident)
    db_session.commit()

    hindsight = Mock(spec=HindsightService)
    records = _demo_records()
    first = seed_demo_incidents(db_session, records, hindsight)
    second = seed_demo_incidents(db_session, records, hindsight)

    assert first.created_incidents == len(records)
    assert first.skipped_incidents == 0
    assert second.created_incidents == 0
    assert second.skipped_incidents == len(records)
    assert first.organization_id == second.organization_id == demo_org.id
    assert db_session.scalar(
        select(func.count(Incident.id)).where(
            Incident.organization_id == demo_org.id
        )
    ) == len(records)
    assert db_session.scalar(
        select(func.count(Evidence.id))
        .join(Incident, Evidence.incident_id == Incident.id)
        .where(Incident.organization_id == demo_org.id)
    ) == len(records)
    assert db_session.scalar(
        select(func.count(Entity.id)).where(Entity.organization_id == demo_org.id)
    ) == 13
    assert db_session.scalar(
        select(func.count(IncidentEntity.incident_id))
        .join(Incident, IncidentEntity.incident_id == Incident.id)
        .where(Incident.organization_id == demo_org.id)
    ) == 17
    assert db_session.scalar(
        select(func.count(MemoryRetention.id)).where(
            MemoryRetention.organization_id == demo_org.id
        )
    ) == len(records)
    assert db_session.scalar(
        select(func.count(AuditLog.id)).where(AuditLog.organization_id == demo_org.id)
    ) == len(records)
    assert db_session.scalar(
        select(func.count(Incident.id)).where(
            Incident.organization_id == other_org.id
        )
    ) == 1
    assert db_session.scalar(
        select(func.count(AuditLog.id)).where(
            AuditLog.organization_id == other_org.id
        )
    ) == 0
    assert hindsight.retain.call_count == len(records)
    assert all(
        call.kwargs["bank_id"] == demo_org.hindsight_bank_id
        for call in hindsight.retain.call_args_list
    )
    assert db_session.get(User, other_user.id).organization_id == other_org.id


def test_demo_seed_refuses_missing_or_mismatched_demo_account(db_session):
    organization = Organization(
        name="TrustLedger Demo Organization",
        hindsight_bank_id="trustledger_demo_missing_user_test",
        hindsight_status="ready",
    )
    db_session.add(organization)
    db_session.commit()

    with pytest.raises(RuntimeError, match="demo account"):
        seed_demo_incidents(
            db_session, _demo_records(), Mock(spec=HindsightService)
        )

    assert db_session.scalar(select(func.count(Incident.id))) == 0


def test_demo_seed_validates_stable_references_before_writing(db_session):
    _demo_tenant(db_session)
    records = _demo_records()
    records[1]["evidence"][0]["source_reference"] = records[0]["evidence"][0][
        "source_reference"
    ]

    with pytest.raises(ValueError, match="must be unique"):
        seed_demo_incidents(db_session, records, Mock(spec=HindsightService))

    assert db_session.scalar(select(func.count(Incident.id))) == 0
