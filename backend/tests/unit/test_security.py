from uuid import uuid4

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_password_hash_verifies_only_correct_password():
    encoded = hash_password("a sufficiently long test password")

    assert verify_password("a sufficiently long test password", encoded)
    assert not verify_password("incorrect", encoded)
    assert not verify_password("anything", "not-a-valid-hash")


def test_access_token_round_trip(monkeypatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "test-token-secret-that-is-long-enough")
    get_settings.cache_clear()
    user_id, organization_id = uuid4(), uuid4()
    try:
        token = create_access_token(user_id, organization_id)
        assert decode_access_token(token) == (user_id, organization_id)
    finally:
        get_settings.cache_clear()
