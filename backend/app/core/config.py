from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    APP_NAME: str = "ASTRA-SENSE Backend"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "LOCAL"
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'astrasense.db').as_posix()}"
    ARTIFACTS_DIR: str = "./app/artifacts"
    LOG_LEVEL: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def artifacts_path(self) -> Path:
        path = Path(self.ARTIFACTS_DIR)
        return path if path.is_absolute() else (BACKEND_DIR / path).resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()
