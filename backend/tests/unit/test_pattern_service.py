from app.database.models import Entity, Incident, IncidentEntity
from app.services.pattern_service import find_related_incidents


def test_related_incidents_only_match_entities_within_the_organization(
    db_session, tenants
):
    organization, _, other_organization, _ = tenants
    entity = Entity(
        organization_id=organization.id,
        entity_type="email",
        entity_value="payments@fictional.example",
        normalized_value="payments@fictional.example",
    )
    db_session.add(entity)
    db_session.flush()
    current = Incident(
        organization_id=organization.id,
        title="Current synthetic incident",
        description="A new payment request",
        incident_type="vendor_payment_fraud",
    )
    matching = Incident(
        organization_id=organization.id,
        title="Earlier synthetic incident",
        description="A previous supplier email",
        incident_type="business_email_compromise",
    )
    foreign = Incident(
        organization_id=other_organization.id,
        title="Other tenant incident",
        description="Must not be returned",
        incident_type="vendor_payment_fraud",
    )
    db_session.add_all([current, matching, foreign])
    db_session.flush()
    db_session.add_all(
        [
            IncidentEntity(incident_id=current.id, entity_id=entity.id),
            IncidentEntity(incident_id=matching.id, entity_id=entity.id),
            IncidentEntity(incident_id=foreign.id, entity_id=entity.id),
        ]
    )
    db_session.commit()

    related = find_related_incidents(db_session, organization.id, current)

    assert [item["incident_id"] for item in related] == [matching.id]
    assert related[0]["shared_entities"][0]["entity_value"] == entity.entity_value
