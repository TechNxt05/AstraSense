from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel


ModuleStatus = Literal["Operational", "Experimental", "In Development", "Planned"]


class ModuleSummary(BaseModel):
    id: str
    name: str
    route: str
    objective: str
    description: str
    status: ModuleStatus
    dataset: str
    capabilities: List[str]


class ExperimentSummaryItem(BaseModel):
    experiment_id: str
    module: str
    model: str
    dataset: str
    execution_time_ms: Optional[float] = None
    status: str
    metrics_summary: Optional[str] = None
    created_at: datetime


class PlatformMetrics(BaseModel):
    total_modules: int
    implemented_modules: int
    available_models: int
    registered_datasets: int
    experiments_recorded: int
    recent_analysis_runs: int


class DashboardSummaryResponse(BaseModel):
    environment: str
    backend_status: str
    database_status: str
    model_registry_status: str
    dataset_availability: str
    last_updated: datetime
    metrics: PlatformMetrics
    modules: List[ModuleSummary]
    recent_experiments: List[ExperimentSummaryItem]
