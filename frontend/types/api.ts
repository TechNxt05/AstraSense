export type ModuleStatus = "Operational" | "Experimental" | "In Development" | "Planned";

export interface HealthResponse {
  status: "healthy" | "degraded";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  database: {
    connected: boolean;
    status: string;
  };
  artifacts: {
    artifacts_dir_exists: boolean;
    spacecraft_artifacts_present: boolean;
    manifest_present: boolean;
  };
}

export interface ModuleSummary {
  id: string;
  name: string;
  route: string;
  objective: string;
  description: string;
  status: ModuleStatus;
  dataset: string;
  capabilities: string[];
}

export interface ExperimentSummaryItem {
  experiment_id: string;
  module: string;
  model: string;
  dataset: string;
  execution_time_ms: number | null;
  status: string;
  metrics_summary: string | null;
  created_at: string;
}

export interface PlatformMetrics {
  total_modules: number;
  implemented_modules: number;
  available_models: number;
  registered_datasets: number;
  experiments_recorded: number;
  recent_analysis_runs: number;
}

export interface DashboardSummaryResponse {
  environment: string;
  backend_status: string;
  database_status: string;
  model_registry_status: string;
  dataset_availability: string;
  last_updated: string;
  metrics: PlatformMetrics;
  modules: ModuleSummary[];
  recent_experiments: ExperimentSummaryItem[];
}

export interface SpacecraftChannelMeta {
  channel_id: string;
  mission: string;
  selected_for_baseline: boolean;
  quality_note: string | null;
  has_artifacts: boolean;
}

export interface SpacecraftDatasetInfo {
  dataset_name: string;
  source: string;
  missions: string[];
  total_channels: number;
  smap_channels: number;
  msl_channels: number;
  baseline_experimental_channels: string[];
  available_detectors: string[];
  baseline_config: {
    rolling_window: number;
    validation_quantile: number;
    split_strategy: string;
    scaler_fit: string;
    note: string;
  };
  scientific_limitation: string;
  artifacts_loaded: boolean;
  known_channel_limitations: Array<{
    channel_id: string;
    mission: string;
    limitation: string;
  }>;
}
