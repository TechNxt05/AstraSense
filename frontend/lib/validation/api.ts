import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.enum(["healthy", "degraded"]),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  timestamp: z.string(),
  database: z.object({
    connected: z.boolean(),
    status: z.string(),
  }),
  artifacts: z.object({
    artifacts_dir_exists: z.boolean(),
    spacecraft_artifacts_present: z.boolean(),
    manifest_present: z.boolean(),
  }),
});

export const moduleStatusSchema = z.enum([
  "Operational",
  "Experimental",
  "In Development",
  "Planned",
]);

export const dashboardSummarySchema = z.object({
  environment: z.string(),
  backend_status: z.string(),
  database_status: z.string(),
  model_registry_status: z.string(),
  dataset_availability: z.string(),
  last_updated: z.string(),
  metrics: z.object({
    total_modules: z.number(),
    implemented_modules: z.number(),
    available_models: z.number(),
    registered_datasets: z.number(),
    experiments_recorded: z.number(),
    recent_analysis_runs: z.number(),
  }),
  modules: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      route: z.string(),
      objective: z.string(),
      description: z.string(),
      status: moduleStatusSchema,
      dataset: z.string(),
      capabilities: z.array(z.string()),
    })
  ),
  recent_experiments: z.array(
    z.object({
      experiment_id: z.string(),
      module: z.string(),
      model: z.string(),
      dataset: z.string(),
      execution_time_ms: z.number().nullable(),
      status: z.string(),
      metrics_summary: z.string().nullable(),
      created_at: z.string(),
    })
  ),
});

export const spacecraftChannelSchema = z.object({
  channel_id: z.string(),
  mission: z.string(),
  selected_for_baseline: z.boolean(),
  quality_note: z.string().nullable(),
  has_artifacts: z.boolean(),
});

export const spacecraftDatasetInfoSchema = z.object({
  dataset_name: z.string(),
  source: z.string(),
  missions: z.array(z.string()),
  total_channels: z.number(),
  smap_channels: z.number(),
  msl_channels: z.number(),
  baseline_experimental_channels: z.array(z.string()),
  available_detectors: z.array(z.string()),
  baseline_config: z.object({
    rolling_window: z.number(),
    validation_quantile: z.number(),
    split_strategy: z.string(),
    scaler_fit: z.string(),
    note: z.string(),
  }),
  scientific_limitation: z.string(),
  artifacts_loaded: z.boolean(),
  known_channel_limitations: z.array(
    z.object({
      channel_id: z.string(),
      mission: z.string(),
      limitation: z.string(),
    })
  ),
});
