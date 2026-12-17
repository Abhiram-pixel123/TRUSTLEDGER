import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_settings_reject_invalid_hindsight_timeout_and_request_limit():
    with pytest.raises(ValidationError):
        Settings(hindsight_timeout_seconds=0)
    with pytest.raises(ValidationError):
        Settings(max_request_bytes=0)
