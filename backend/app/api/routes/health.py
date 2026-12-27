from datetime import datetime, timezone
from fastapi import APIRouter

from app.core.config import get_settings
from app.database.connection import check_database_health
from app.schemas.health import ArtifactStatus, HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="System health check")
def get_health() -> HealthResponse:
    """Return backend, database, and artifact availability status."""
    settings = get_settings()
    db_ok, db_message = check_database_health()

    artifacts_dir = settings.artifacts_path
    spacecraft_dir = artifacts_dir / "spacecraft"
    manifest_file = spacecraft_dir / "manifest.json"

    has_spacecraft_files = False
    if spacecraft_dir.exists() and spacecraft_dir.is_dir():
        has_spacecraft_files = any(
            p.name != ".gitkeep" for p in spacecraft_dir.rglob("*") if p.is_file()
        )

    return HealthResponse(
        status="healthy" if db_ok else "degraded",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        timestamp=datetime.now(timezone.utc),
        database={"connected": db_ok, "status": db_message},
        artifacts=ArtifactStatus(
            artifacts_dir_exists=artifacts_dir.exists(),
            spacecraft_artifacts_present=has_spacecraft_files,
            manifest_present=manifest_file.exists(),
        ),
    )
