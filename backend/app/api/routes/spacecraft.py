from fastapi import APIRouter

from app.core.config import get_settings
from app.schemas.spacecraft import SpacecraftChannelMeta, SpacecraftDatasetInfo

router = APIRouter(prefix="/spacecraft", tags=["spacecraft"])

BASELINE_CHANNELS: list[SpacecraftChannelMeta] = [
    SpacecraftChannelMeta(channel_id="C-1", mission="SMAP", selected_for_baseline=True),
    SpacecraftChannelMeta(
        channel_id="F-5",
        mission="SMAP",
        selected_for_baseline=True,
        quality_note="Substantial train-validation-test variation differences observed in Colab diagnostics.",
    ),
    SpacecraftChannelMeta(
        channel_id="D-16",
        mission="SMAP",
        selected_for_baseline=True,
        quality_note="Constant raw validation segment identified in Colab diagnostics.",
    ),
    SpacecraftChannelMeta(channel_id="M-3", mission="MSL", selected_for_baseline=True),
    SpacecraftChannelMeta(
        channel_id="A-8",
        mission="SMAP",
        selected_for_baseline=True,
        quality_note="Extremely compressed validation variation identified in Colab diagnostics.",
    ),
    SpacecraftChannelMeta(
        channel_id="A-9",
        mission="SMAP",
        selected_for_baseline=True,
        quality_note="Strongly compressed validation distribution identified in Colab diagnostics.",
    ),
    SpacecraftChannelMeta(channel_id="T-2", mission="MSL", selected_for_baseline=True),
]


@router.get("/dataset-info", response_model=SpacecraftDatasetInfo, summary="Spacecraft dataset metadata")
def get_dataset_info() -> SpacecraftDatasetInfo:
    """Return metadata, baseline configuration, and known limitations for NASA SMAP/MSL."""
    settings = get_settings()
    spacecraft_dir = settings.artifacts_path / "spacecraft"
    artifacts_loaded = (
        spacecraft_dir.exists()
        and any(p.name != ".gitkeep" for p in spacecraft_dir.rglob("*") if p.is_file())
    )

    return SpacecraftDatasetInfo(
        dataset_name="NASA SMAP & MSL Spacecraft Anomaly Detection Dataset (Telemanom)",
        source="https://huggingface.co/datasets/appleparan/telemanom",
        missions=["SMAP", "MSL"],
        total_channels=82,
        smap_channels=55,
        msl_channels=27,
        baseline_experimental_channels=[c.channel_id for c in BASELINE_CHANNELS],
        available_detectors=["Global Z-score", "Rolling Z-score", "Rolling MAD"],
        baseline_config={
            "rolling_window": 50,
            "validation_quantile": 0.99,
            "split_strategy": "Chronological train-fit / validation / test",
            "scaler_fit": "train-fit portion only",
            "note": "Historical Colab baseline settings (Cells 1-27), not universally optimal.",
        },
        scientific_limitation=(
            "SMAP/MSL contains anonymized, fragmented telemetry channels and does not represent "
            "complete synchronized spacecraft subsystem telemetry. Benchmark results do not "
            "demonstrate operational spacecraft fault-detection capability."
        ),
        artifacts_loaded=artifacts_loaded,
        known_channel_limitations=[
            {"channel_id": c.channel_id, "mission": c.mission, "limitation": c.quality_note}
            for c in BASELINE_CHANNELS
            if c.quality_note
        ],
    )


@router.get("/channels", response_model=list[SpacecraftChannelMeta], summary="List experimental spacecraft channels")
def list_channels() -> list[SpacecraftChannelMeta]:
    """Return the experimental baseline channels and their diagnostic quality notes."""
    folder = get_settings().artifacts_path / "spacecraft"
    names = [p.name for p in folder.rglob("*") if p.is_file()] if folder.exists() else []
    return [
        c.model_copy(update={"has_artifacts": any(n.split(".")[0].split("_")[0] == c.channel_id for n in names)})
        for c in BASELINE_CHANNELS
    ]
