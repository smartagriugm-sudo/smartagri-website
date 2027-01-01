import type { JSX } from "react";
import type { TopicId } from "../lib/technology-story";
import { DecisionVisual, ImageryVisual, SoilVisual } from "./AcademyEstateVisuals";
import { ControlVisual } from "./AcademyFieldVisuals";
import { ClimateVisual } from "./AcademyIndoorVisuals";
import { TraceVisual } from "./AcademyInformaticsVisuals";
import { OperationVisual } from "./AcademyIrrigationVisuals";
import { CountVisual, IndexVisual } from "./AcademyUavVisuals";
import { FertilizerScene } from "./ResearchEstateScenes";
import { BirdScene, FruitScene, TractorScene } from "./ResearchFieldScenes";
import { AeroponicScene, PlantSignalScene, TipburnScene } from "./ResearchIndoorScenes";
import { AirScene, CooperativeScene, KnowledgeScene } from "./ResearchInformaticsScenes";
import { ForecastScene, GateScene, OperatorScene } from "./ResearchIrrigationScenes";
import { PlotScene, ZoningScene } from "./ResearchUavScenes";
import { LearningScene, QualityScene, SensorScene } from "./TechnologyDataScenes";
import { CalibrationScene, NeedScene, UniformityScene } from "./TechnologyFieldScenes";
import { HyperspectralScene } from "./TechnologyHyperspectralScene";
import { HealthScene, LightScene } from "./TechnologyIndoorScenes";
import { SpectralSensorScene, StressScene, TissueScene } from "./TechnologySignalScenes";
import { MissionScene, MosaicScene } from "./TechnologyUavScenes";
import { PlantingScene, StationScene } from "./TechnologyWaterScenes";

/** The drawing of every topic in lib/technology-story.ts. */
const SCENES: Record<TopicId, () => JSX.Element> = {
  sprinkler: ControlVisual, tractor: TractorScene, bird: BirdScene, fruit: FruitScene,
  sipasi: OperationVisual, discharge: ForecastScene, gate: GateScene, operator: OperatorScene,
  dose: DecisionVisual, soil: SoilVisual, fertilizer: FertilizerScene, palm: ImageryVisual,
  papaya: CountVisual, canopy: IndexVisual, plots: PlotScene, zones: ZoningScene,
  vpd: ClimateVisual, aeroponic: AeroponicScene, signal: PlantSignalScene, tipburn: TipburnScene,
  cooperative: CooperativeScene, knowledge: KnowledgeScene, trace: TraceVisual, air: AirScene,
  calibration: CalibrationScene, uniformity: UniformityScene, demand: NeedScene,
  station: StationScene, planting: PlantingScene,
  mission: MissionScene, mosaic: MosaicScene,
  offline: SensorScene, quality: QualityScene, learning: LearningScene,
  light: LightScene, stomata: HealthScene,
  tissue: TissueScene, stress: StressScene, hypercube: HyperspectralScene, spectral: SpectralSensorScene,
};

/** Loaded apart from the page (see TechnologyExplorer), so the drawings don't hold up the text. */
export default function TechnologyScene({ topic }: { topic: TopicId }) {
  const Picture = SCENES[topic];
  return <Picture />;
}
