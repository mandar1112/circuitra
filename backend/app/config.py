"""Central configuration loaded from environment variables and an optional .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings. Keep secrets out of source control."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="CIRCUITRA_",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "Circuitra Backend"
    version: str = "0.1.0"
    environment: str = "development"
    api_prefix: str = "/api"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return one cached settings instance for the application process."""
    return Settings()
