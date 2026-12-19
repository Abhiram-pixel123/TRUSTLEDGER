from unittest.mock import Mock

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.api.dependencies import get_db, get_hindsight_service
from app.api.routes import auth as auth_routes
from app.core.config import Settings
from app.core.security import create_access_token
from app.database.models import Incident, Organization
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


def test_demo_login_is_hidden_outside_development(
    db_engine, monkeypatch
):
    session_factory = sessionmaker(
        bind=db_engine, autoflush=False, expire_on_commit=False
    )

    def override_db():
        with session_factory() as db:
            yield db

    fake_hindsight = Mock(spec=HindsightService)
    monkeypatch.setattr(
        auth_routes,
        "get_settings",
        lambda: Settings(
            environment="production",
            jwt_secret_key="unit-test-secret-value-long-enough-for-jwt",
        ),
    )
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_hindsight_service] = lambda: fake_hindsight
    try:
        with TestClient(app) as client:
            response = client.post("/api/auth/demo")
        assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_memory_status_retries_unavailable_organization_bank(db_engine, tenants):
    organization, user, _other_organization, _other_user = tenants
    organization.hindsight_status = "unavailable"
    session_factory = sessionmaker(
        bind=db_engine, autoflush=False, expire_on_commit=False
    )
    with session_factory() as db:
        db.merge(organization)
        db.commit()

    def override_db():
        with session_factory() as db:
            db_sessions.append(db)
            yield db

    db_sessions = []
    fake_hindsight = Mock(spec=HindsightService)

    def check_status():
        assert db_sessions
        assert not db_sessions[0].in_transaction()
        return {"status": "ok", "api_version": "1.3.2"}

    fake_hindsight.check_status.side_effect = check_status
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_hindsight_service] = lambda: fake_hindsight
    token = create_access_token(user.id, organization.id)
    try:
        with TestClient(app) as client:
            response = client.get(
                "/api/memory/status",
                headers={"Authorization": f"Bearer {token}"},
            )

        assert response.status_code == 200
        assert response.json()["bank_status"] == "ready"
        fake_hindsight.ensure_bank.assert_called_once_with(
            organization.hindsight_bank_id,
            organization.name,
        )
        with session_factory() as db:
            assert db.get(Organization, organization.id).hindsight_status == "ready"
    finally:
        app.dependency_overrides.clear()
