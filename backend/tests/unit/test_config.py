import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_settings_reject_invalid_hindsight_timeout_and_request_limit():
    with pytest.raises(ValidationError):
        Settings(hindsight_timeout_seconds=0)
    with pytest.raises(ValidationError):
        Settings(max_request_bytes=0)


def test_production_settings_require_a_long_jwt_secret():
    with pytest.raises(ValidationError, match="JWT_SECRET_KEY"):
        Settings(environment="production", jwt_secret_key="too-short")


def test_production_settings_accept_a_long_jwt_secret():
    settings = Settings(
        environment="production",
        jwt_secret_key="unit-test-secret-value-long-enough-for-jwt",
    )

    assert settings.environment == "production"


@pytest.mark.parametrize("scheme", ["postgres", "postgresql"])
def test_settings_normalize_railway_postgres_urls(scheme):
    settings = Settings(
        database_url=f"{scheme}://user:password@postgres.railway.internal:5432/railway"
    )

    assert settings.database_url == (
        "postgresql+psycopg://user:password@postgres.railway.internal:5432/railway"
    )


def test_settings_preserve_non_postgres_database_urls():
    settings = Settings(database_url="sqlite+pysqlite:///./trustledger-local.db")

    assert settings.database_url == "sqlite+pysqlite:///./trustledger-local.db"
