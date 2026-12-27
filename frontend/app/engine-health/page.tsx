import { PlannedModulePage } from "@/components/shared/planned-module-page";

export default function EngineHealthPage() {
  return (
    <PlannedModulePage
      title="Predictive Maintenance & Engine Health"
      subtitle="Estimate Remaining Useful Life (RUL) and monitor turbofan engine degradation across NASA C-MAPSS subsets."
      status="Planned"
      dataset="NASA C-MAPSS (FD001, FD002, FD003, FD004)"
      dataSources={[
        { label: "NASA C-MAPSS Turbofan Engine Degradation Simulation Dataset" },
      ]}
      plannedModels={[
        "Linear Regression",
        "Random Forest",
        "Gradient Boosting",
        "XGBoost",
        "LightGBM",
        "LSTM",
        "GRU",
        "1D CNN",
        "TCN",
      ]}
      metrics={["MAE", "RMSE", "PHM Score"]}
      plannedFeatures={[
        "Engine-level data splits to prevent window leakage across the same engine",
        "Operating cycle timeline and multi-sensor degradation curves",
        "Predicted RUL with properly estimated confidence intervals",
        "Sensor contribution analysis and cross-model comparison",
      ]}
      scientificGuardrail="Module is currently in Planned status. Predicted RUL values in future releases must never be presented as guaranteed failure times."
    />
  );
}
