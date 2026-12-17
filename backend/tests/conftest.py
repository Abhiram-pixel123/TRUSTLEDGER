import os
from collections.abc import Generator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("JWT_SECRET_KEY", "unit-test-only-secret-value-that-is-long-enough")

from app.core.security import hash_password
from app.database.base import Base
from app.database.models import Organization, User


@pytest.fixture
def db_engine():
    engine = create_engine(
        "sqlite+pysqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def db_session(db_engine) -> Generator[Session, None, None]:
    testing_session = sessionmaker(
        bind=db_engine, autoflush=False, expire_on_commit=False
    )
    db = testing_session()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def tenants(db_session: Session) -> tuple[Organization, User, Organization, User]:
    organization_a = Organization(
        name="Northwind Demo",
        hindsight_bank_id=f"trustledger_org_{uuid4().hex}",
        hindsight_status="ready",
    )
    organization_b = Organization(
        name="Contoso Demo",
        hindsight_bank_id=f"trustledger_org_{uuid4().hex}",
        hindsight_status="ready",
    )
    db_session.add_all([organization_a, organization_b])
    db_session.flush()
    user_a = User(
        organization_id=organization_a.id,
        email="investigator-a@example.test",
        hashed_password=hash_password("safe-test-password-a"),
        role="admin",
    )
    user_b = User(
        organization_id=organization_b.id,
        email="investigator-b@example.test",
        hashed_password=hash_password("safe-test-password-b"),
        role="admin",
    )
    db_session.add_all([user_a, user_b])
    db_session.commit()
    return organization_a, user_a, organization_b, user_b
