import { PlannedModulePage } from "@/components/shared/planned-module-page";

export default function MarsTerrainPage() {
  return (
    <PlannedModulePage
      title="Mars Rover Terrain Intelligence"
      subtitle="Semantic segmentation of Martian surface imagery for terrain-aware rover traversability analysis."
      status="Planned"
      dataset="NASA AI4Mars"
      dataSources={[
        {
          label: "NASA Data Portal — AI4Mars",
          url: "https://data.nasa.gov/dataset/ai4mars-a-dataset-for-terrain-aware-autonomous-driving-on-mars",
        },
        {
          label: "Zenodo Record 15995036",
          url: "https://zenodo.org/records/15995036",
        },
      ]}
      plannedModels={[
        "U-Net",
        "U-Net (ResNet Encoder)",
        "DeepLabV3+",
        "SegFormer",
      ]}
      metrics={["mIoU", "Dice", "Pixel Accuracy", "Per-class IoU"]}
      plannedFeatures={[
        "Mars rover image viewer with original, mask, and overlay modes",
        "Validated image upload pipeline with size and format checks",
        "Terrain class distribution and per-class confidence maps",
        "Scientifically supported traversability analysis",
      ]}
      scientificGuardrail="Module is currently in Planned status. Semantic segmentation outputs must never be equated with guaranteed autonomous rover navigation."
    />
  );
}
