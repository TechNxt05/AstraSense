from datetime import datetime, timezone
from fastapi import APIRouter

from app.core.config import get_settings
from app.database.connection import check_database_health
from app.schemas.dashboard import (
    DashboardSummaryResponse,
    ModuleSummary,
    PlatformMetrics,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


MODULES: list[ModuleSummary] = [
    ModuleSummary(
        id="spacecraft-telemetry",
        name="Spacecraft Telemetry Intelligence",
        route="/spacecraft",
        objective="Detect anomalous telemetry intervals across anonymized SMAP/MSL spacecraft channels.",
        description="Statistical and ML anomaly detection for NASA SMAP & MSL benchmark telemetry.",
        status="Experimental",
        dataset="NASA SMAP / MSL (Telemanom)",
        capabilities=[
            "Dataset metadata & channel registry",
            "Colab statistical baseline architecture",
            "Artifact import pipeline (pending export)",
        ],
    ),
    ModuleSummary(
        id="engine-health",
        name="Predictive Maintenance & Engine Health",
        route="/engine-health",
        objective="Estimate Remaining Useful Life (RUL) and monitor turbofan degradation.",
        description="Engine-level RUL forecasting and sensor trend diagnostics on NASA C-MAPSS.",
        status="Planned",
        dataset="NASA C-MAPSS (FD001–FD004)",
        capabilities=["Module boundary defined", "Evaluation metrics specified (MAE, RMSE, PHM)"],
    ),
    ModuleSummary(
        id="mars-terrain",
        name="Mars Rover Terrain Intelligence",
        route="/mars-terrain",
        objective="Semantic segmentation of Martian surface terrain for rover traversability analysis.",
        description="Pixel-level terrain classification using NASA AI4Mars imagery.",
        status="Planned",
        dataset="NASA AI4Mars",
        capabilities=["Module boundary defined", "Metrics specified (mIoU, Dice, Pixel Accuracy)"],
    ),
    ModuleSummary(
        id="exoplanet-finder",
        name="Exoplanet Finder",
        route="/exoplanet",
        objective="Identify transit-like signals and rank exoplanet candidates in stellar light curves.",
        description="Light curve inspection and candidate classification from Kepler / Exoplanet Archive.",
        status="Planned",
        dataset="NASA Exoplanet Archive / Kepler",
        capabilities=["Module boundary defined", "Metrics specified (PR-AUC, ROC-AUC, F1)"],
    ),
    ModuleSummary(
        id="earth-observation",
        name="Earth Observation & Environmental Intelligence",
        route="/earth-observation",
        objective="Multi-date geospatial change detection, NDVI, deforestation, and burned-area mapping.",
        description="Satellite imagery analysis combining Landsat 8/9, MODIS, FIRMS, and Sentinel-2.",
        status="Planned",
        dataset="Landsat 8/9, MODIS, FIRMS, Sentinel-2",
        capabilities=["Module boundary defined", "Geospatial provenance tracking"],
    ),
    ModuleSummary(
        id="asteroid-tracker",
        name="Asteroid & Near-Earth Object Tracker",
        route="/asteroid-tracker",
        objective="Track upcoming NEO close approaches and orbital parameters from authoritative JPL data.",
        description="Data engineering and astronomy visualization via NASA/JPL Small-Body & CAD APIs.",
        status="Planned",
        dataset="JPL Small-Body Database & CAD API",
        capabilities=["Module boundary defined", "Authoritative ephemeris data focus"],
    ),
]


@router.get("/summary", response_model=DashboardSummaryResponse, summary="Platform overview summary")
def get_dashboard_summary() -> DashboardSummaryResponse:
    """Return real platform counts, module statuses, and system health."""
    settings = get_settings()
    db_ok, db_message = check_database_health()

    spacecraft_dir = settings.artifacts_path / "spacecraft"
    has_artifacts = (
        spacecraft_dir.exists()
        and any(p.name != ".gitkeep" for p in spacecraft_dir.rglob("*") if p.is_file())
    )

    implemented_count = sum(1 for m in MODULES if m.status in ("Operational", "Experimental"))

    return DashboardSummaryResponse(
        environment=settings.ENVIRONMENT,
        backend_status="online",
        database_status=db_message if db_ok else f"degraded ({db_message})",
        model_registry_status="initialized (0 artifacts imported)" if not has_artifacts else "artifacts detected",
        dataset_availability="SMAP/MSL metadata registered; raw artifacts pending import"
        if not has_artifacts
        else "SMAP/MSL artifacts available",
        last_updated=datetime.now(timezone.utc),
        metrics=PlatformMetrics(
            total_modules=len(MODULES),
            implemented_modules=implemented_count,
            available_models=0,
            registered_datasets=1,
            experiments_recorded=0,
            recent_analysis_runs=0,
        ),
        modules=MODULES,
        recent_experiments=[],
    )
