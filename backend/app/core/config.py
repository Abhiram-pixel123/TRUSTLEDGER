from functools import lru_cache

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "TrustLedger"
    environment: str = "development"
    database_url: str = (
        "postgresql+psycopg://trustledger:trustledger_dev@localhost:5432/trustledger"
    )
    hindsight_base_url: str = "http://localhost:8888"
    hindsight_api_key: SecretStr | None = None
    hindsight_timeout_seconds: float = Field(default=30.0, gt=0, le=300)
    jwt_secret_key: SecretStr | None = None
    access_token_expire_minutes: int = Field(default=30, gt=0, le=1440)
    max_request_bytes: int = Field(default=1_000_000, gt=0, le=10_000_000)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("database_url")
    @classmethod
    def use_psycopg_driver(cls, value: str) -> str:
        scheme, separator, remainder = value.partition("://")
        if separator and scheme.casefold() in {"postgres", "postgresql"}:
            return f"postgresql+psycopg://{remainder}"
        return value

    @model_validator(mode="after")
    def validate_production_jwt_secret(self) -> "Settings":
        if self.environment.strip().casefold() == "production" and (
            self.jwt_secret_key is None
            or len(self.jwt_secret_key.get_secret_value()) < 32
        ):
            raise ValueError(
                "JWT_SECRET_KEY must contain at least 32 characters in production"
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
