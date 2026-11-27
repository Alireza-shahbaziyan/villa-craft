import type { ProjectData, SceneSettings, PlotConfig } from "@/types";
import { SCHEMA_VERSION } from "@/lib/validators/project";
import { createId } from "@/lib/utils/id";

export const DEFAULT_SETTINGS: SceneSettings = {
  quality: "balanced",
  shadows: true,
  showGrid: true,
  snapToGrid: true,
  gridSize: 0.5,
  showMeasurements: true,
  constrainToPlot: true,
  sunElevation: 42,
  sunAzimuth: 135,
  ambientIntensity: 0.55,
  autoRotate: false,
  snapToAngle: true,
  snapToPoints: true,
};

export interface ProjectSetupInput {
  name: string;
  width: number;
  length: number;
  shape: PlotConfig["shape"];
  points: Array<{ x: number; z: number }>;
  groundMaterial: PlotConfig["groundMaterial"];
  elevation: number;
}

export function createProjectData(input: ProjectSetupInput): ProjectData {
  const now = Date.now();
  return {
    meta: {
      id: createId("project"),
      name: input.name,
      createdAt: now,
      updatedAt: now,
    },
    plot: {
      shape: input.shape,
      width: input.width,
      length: input.length,
      polygon: input.shape === "polygon" ? input.points.map((p) => ({ x: p.x, y: 0, z: p.z })) : [],
      elevation: input.elevation,
      groundMaterial: input.groundMaterial,
      showBoundaries: true,
    },
    objects: [],
    camera: {
      position: { x: input.width * 0.8, y: input.width * 0.65, z: input.length * 0.55 },
      target: { x: 0, y: 0, z: 0 },
    },
    settings: { ...DEFAULT_SETTINGS },
    schemaVersion: SCHEMA_VERSION,
  };
}
