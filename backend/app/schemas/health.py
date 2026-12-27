from datetime import datetime
from typing import Dict, Literal
from pydantic import BaseModel


class ArtifactStatus(BaseModel):
    artifacts_dir_exists: bool
    spacecraft_artifacts_present: bool
    manifest_present: bool


class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    database: Dict[str, str | bool]
    artifacts: ArtifactStatus
