from unittest.mock import Mock

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.api.dependencies import get_db, get_hindsight_service
from app.core.security import create_access_token
from app.database.models import Incident
from app.main import app
from app.services.hindsight_service import HindsightService


def test_api_does_not_expose_another_organization_incident(
    db_engine, tenants
):
    organization_a, user_a, organization_b, _ = tenants
    session_factory = sessionmaker(
        bind=db_engine, autoflush=False, expire_on_commit=False
    )
    with session_factory() as db:
        private_incident = Incident(
            organization_id=organization_b.id,
            title="Private synthetic incident",
            description="Tenant B record",
            incident_type="vendor_payment_fraud",
        )
        db.add(private_incident)
        db.commit()
        private_id = private_incident.id

    def override_db():
        with session_factory() as db:
            yield db

    fake_hindsight = Mock(spec=HindsightService)
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_hindsight_service] = lambda: fake_hindsight
    token = create_access_token(user_a.id, organization_a.id)
    try:
        with TestClient(app) as client:
            response = client.get(
                f"/api/incidents/{private_id}",
                headers={"Authorization": f"Bearer {token}"},
            )
        assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()
