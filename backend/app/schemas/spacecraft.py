from typing import List, Optional
from pydantic import BaseModel


class SpacecraftChannelMeta(BaseModel):
    channel_id: str
    mission: str
    selected_for_baseline: bool
    quality_note: Optional[str] = None
    has_artifacts: bool = False


class SpacecraftDatasetInfo(BaseModel):
    dataset_name: str
    source: str
    missions: List[str]
    total_channels: int
    smap_channels: int
    msl_channels: int
    baseline_experimental_channels: List[str]
    available_detectors: List[str]
    baseline_config: dict
    scientific_limitation: str
    artifacts_loaded: bool
    known_channel_limitations: List[dict]
