from uuid import UUID

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    organization_id: UUID | None = None
    email: str = Field(
        min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    )
    password: str = Field(min_length=1, max_length=256)


class RegisterRequest(BaseModel):
    organization_name: str = Field(min_length=2, max_length=200)
    email: str = Field(
        min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    )
    password: str = Field(min_length=8, max_length=256)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
