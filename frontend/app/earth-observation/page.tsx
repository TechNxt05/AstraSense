import { PlannedModulePage } from "@/components/shared/planned-module-page";

export default function EarthObservationPage() {
  return (
    <PlannedModulePage
      title="Earth Observation & Environmental Intelligence"
      subtitle="Multi-date satellite imagery analysis, NDVI vegetation indices, deforestation, and burned-area mapping."
      status="Planned"
      dataset="Landsat 8/9 (NASA/USGS), MODIS & FIRMS (NASA), Sentinel-2 (ESA)"
      dataSources={[
        { label: "NASA/USGS Landsat 8 & 9" },
        { label: "NASA MODIS & FIRMS" },
        { label: "ESA Sentinel-2 (Copernicus)" },
      ]}
      plannedModels={[
        "Random Forest",
        "XGBoost",
        "U-Net",
        "Siamese U-Net",
        "DeepLabV3+",
      ]}
      metrics={["IoU", "F1", "NDVI Delta", "Change Detection Precision/Recall"]}
      plannedFeatures={[
        "Leaflet / MapLibre geospatial satellite viewer",
        "Multi-date comparison and NDVI visualization",
        "Deforestation, burned-area, and water-body change maps",
      ]}
      scientificGuardrail="Module is currently in Planned status. Data provenance is explicitly tracked: Sentinel-2 is an ESA mission, while Landsat is a joint NASA/USGS programme."
    />
  );
}
