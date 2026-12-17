import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt

from app.core.config import get_settings

PASSWORD_ITERATIONS = 310_000
JWT_ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return "pbkdf2_sha256${}${}${}".format(
        PASSWORD_ITERATIONS,
        base64.urlsafe_b64encode(salt).decode("ascii"),
        base64.urlsafe_b64encode(digest).decode("ascii"),
    )


def verify_password(password: str, password_hash: str) -> bool:
    try:
        algorithm, iterations, encoded_salt, encoded_digest = password_hash.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        iteration_count = int(iterations)
        if not 100_000 <= iteration_count <= 1_000_000:
            return False
        salt = base64.urlsafe_b64decode(encoded_salt.encode("ascii"))
        expected = base64.urlsafe_b64decode(encoded_digest.encode("ascii"))
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt, iteration_count
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


def create_access_token(user_id: UUID, organization_id: UUID) -> str:
    secret = get_settings().jwt_secret_key
    if secret is None or len(secret.get_secret_value()) < 32:
        raise RuntimeError("JWT_SECRET_KEY must contain at least 32 characters")
    now = datetime.now(timezone.utc)
    expires = now + timedelta(minutes=get_settings().access_token_expire_minutes)
    return jwt.encode(
        {
            "sub": str(user_id),
            "org": str(organization_id),
            "iat": now,
            "exp": expires,
        },
        secret.get_secret_value(),
        algorithm=JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> tuple[UUID, UUID]:
    secret = get_settings().jwt_secret_key
    if secret is None or len(secret.get_secret_value()) < 32:
        raise RuntimeError("JWT_SECRET_KEY must contain at least 32 characters")
    payload = jwt.decode(
        token, secret.get_secret_value(), algorithms=[JWT_ALGORITHM]
    )
    return UUID(payload["sub"]), UUID(payload["org"])
