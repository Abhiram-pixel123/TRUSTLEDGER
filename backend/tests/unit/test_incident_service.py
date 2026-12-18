from unittest.mock import Mock

from app.core.exceptions import HindsightUnavailable
from app.database.models import MemoryRetention
from app.database.models import Entity, IncidentEntity
from app.schemas.incident import IncidentCreate, IncidentRead, IncidentUpdate
from app.services.hindsight_service import HindsightService
from app.services.incident_service import (
    create_incident,
    get_incident,
    list_incidents,
    update_incident,
)
from sqlalchemy import select


def test_incident_is_tenant_scoped_and_retained(db_session, tenants):
    organization, user, other_organization, _ = tenants
    hindsight = Mock(spec=HindsightService)
    payload = IncidentCreate(
        title="Synthetic invoice mismatch",
        description="Invoice INV-2026-03 came from billing@vendor.example.",
        entities=[{"entity_type": "vendor", "value": "Fictional Vendor"}],
        evidence=[
            {
                "evidence_type": "invoice",
                "description": "Synthetic invoice record",
                "source_reference": "demo://invoice/1",
            }
        ],
    )

    created = create_incident(
        db_session,
        organization_id=organization.id,
        actor_id=user.id,
        payload=payload,
        hindsight=hindsight,
    )

    assert created.memory_status == "retained"
    created_entities = {
        (entity.entity_type, entity.entity_value) for entity in created.entities
    }
    assert {
        ("vendor", "Fictional Vendor"),
        ("email", "billing@vendor.example"),
        ("domain", "vendor.example"),
        ("invoice_id", "INV-2026-03"),
    }.issubset(created_entities)
    listed = list_incidents(db_session, organization.id)
    serialized = IncidentRead.model_validate(listed[0])
    assert {
        (entity.entity_type, entity.entity_value) for entity in serialized.entities
    } == created_entities
    assert get_incident(db_session, organization.id, created.id) is not None
    assert get_incident(db_session, other_organization.id, created.id) is None
    hindsight.retain.assert_called_once()
    retention = db_session.query(MemoryRetention).one()
    assert '"verification_status": "unverified"' in retention.content
    assert retention.status == "retained"


def test_hindsight_failure_is_visible_and_retryable(db_session, tenants):
    organization, user, _, _ = tenants
    hindsight = Mock(spec=HindsightService)
    hindsight.retain.side_effect = HindsightUnavailable("Hindsight retain request failed")

    created = create_incident(
        db_session,
        organization_id=organization.id,
        actor_id=user.id,
        payload=IncidentCreate(title="Supplier request", description="Unverified email."),
        hindsight=hindsight,
    )

    retention = db_session.query(MemoryRetention).one()
    assert created.memory_status == "failed"
    assert retention.status == "failed"
    assert retention.attempts == 1


def test_updating_incident_refreshes_extracted_entities_and_keeps_supplied_ones(
    db_session, tenants
):
    organization, user, _, _ = tenants
    hindsight = Mock(spec=HindsightService)
    created = create_incident(
        db_session,
        organization_id=organization.id,
        actor_id=user.id,
        payload=IncidentCreate(
            title="Synthetic payment inquiry",
            description="Message from old@fictional.example",
            entities=[{"entity_type": "vendor", "value": "Fictional Supplier 17"}],
        ),
        hindsight=hindsight,
    )

    updated = update_incident(
        db_session,
        organization_id=organization.id,
        actor_id=user.id,
        incident_id=created.id,
        payload=IncidentUpdate(description="Follow-up from new@fictional.example"),
        hindsight=hindsight,
    )

    assert updated is not None
    links = db_session.execute(
        select(Entity.entity_type, Entity.normalized_value)
        .join(IncidentEntity, IncidentEntity.entity_id == Entity.id)
        .where(IncidentEntity.incident_id == created.id)
    ).all()
    linked_entities = set(links)
    assert ("email", "new@fictional.example") in linked_entities
    assert ("domain", "fictional.example") in linked_entities
    assert ("vendor", "fictional supplier 17") in linked_entities
    assert ("email", "old@fictional.example") not in linked_entities
