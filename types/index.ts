/**
 * Core domain types for VillaCraft.
 * World scale: 1 three.js unit = 1 meter.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Dimensions {
  /** Size along the X axis (meters). */
  width: number;
  /** Size along the Z axis (meters). */
  length: number;
  /** Size along the Y axis (meters). */
  height: number;
}

/* ------------------------------------------------------------------ */
/* Assets                                                              */
/* ------------------------------------------------------------------ */

export const ASSET_CATEGORIES = [
  "buildings",
  "walls",
  "trees",
  "bushes",
  "flowers",
  "grass",
  "water",
  "gazebos",
  "pools",
  "furniture",
  "paths",
  "lighting",
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_KINDS = [
  "building",
  "wall",
  "gate",
  "tree",
  "bush",
  "flower",
  "grass",
  "waterChannel",
  "pool",
  "pond",
  "fountain",
  "waterfall",
  "reflectingPool",
  "gazebo",
  "pergola",
  "pavilion",
  "seating",
  "dining",
  "bench",
  "table",
  "bbq",
  "kitchen",
  "parking",
  "path",
  "light",
] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const MATERIAL_PRESET_IDS = [
  "stucco",
  "stone",
  "brick",
  "concrete",
  "wood",
  "darkWood",
  "metal",
  "glass",
  "marble",
  "tile",
  "gravel",
  "foliage",
  "trunk",
  "water",
  "grass",
] as const;
export type MaterialPresetId = (typeof MATERIAL_PRESET_IDS)[number];

export type RoofStyle = "flat" | "pitched" | "dome";
export type BuildingStyle = "modern" | "traditional" | "glass" | "classic";

export interface ObjectParams {
  /* buildings */
  floors?: number;
  floorHeight?: number;
  roofStyle?: RoofStyle;
  buildingStyle?: BuildingStyle;
  hasWindows?: boolean;
  /* polyline objects (walls, fences, water channels) */
  points?: Vec3[];
  thickness?: number;
  width?: number;
  depth?: number;
  hasGate?: boolean;
  gateWidth?: number;
  /* vegetation */
  style?: string;
  variant?: number;
  randomRotation?: boolean;
  randomScale?: boolean;
  density?: number;
  /* water */
  flowSpeed?: number;
  reflective?: boolean;
  /* lighting */
  intensity?: number;
  lit?: boolean;
  castLight?: boolean;
}

export interface SceneObject {
  id: string;
  assetId: string;
  kind: AssetKind;
  name: string;
  position: Vec3;
  /** Rotation in degrees around each axis. */
  rotation: Vec3;
  scale: Vec3;
  dimensions: Dimensions;
  material: MaterialPresetId;
  color: string;
  visible: boolean;
  locked: boolean;
  groupId: string | null;
  params: ObjectParams;
}

/* ------------------------------------------------------------------ */
/* Plot / terrain                                                      */
/* ------------------------------------------------------------------ */

export const GROUND_MATERIAL_IDS = ["grass", "dryGrass", "soil", "sand", "stone", "concrete"] as const;
export type GroundMaterialId = (typeof GROUND_MATERIAL_IDS)[number];

export type PlotShape = "rectangle" | "polygon";

export interface PlotConfig {
  shape: PlotShape;
  /** Rectangle width along X (meters). */
  width: number;
  /** Rectangle length along Z (meters). */
  length: number;
  /** Custom outline for polygon plots (XZ plane, meters). */
  polygon: Vec3[];
  /** Terrain elevation offset (meters). */
  elevation: number;
  groundMaterial: GroundMaterialId;
  showBoundaries: boolean;
}

/* ------------------------------------------------------------------ */
/* Scene settings                                                      */
/* ------------------------------------------------------------------ */

export type QualityPreset = "performance" | "balanced" | "high";
export type CameraMode = "orbit" | "top" | "perspective" | "firstPerson";
export type ToolId = "select" | "move" | "rotate" | "scale" | "wall" | "channel";

export interface SceneSettings {
  quality: QualityPreset;
  shadows: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  gridSize: number;
  showMeasurements: boolean;
  constrainToPlot: boolean;
  sunElevation: number;
  sunAzimuth: number;
  ambientIntensity: number;
  autoRotate: boolean;
  /** CAD-style angle snapping (0°, 45°, 90°…) for the drawing tools. */
  snapToAngle: boolean;
  /** Snap the drawing cursor to existing wall / channel endpoints. */
  snapToPoints: boolean;
}

/** Live parameters of the wall / channel drawing tools. */
export interface WallDraft {
  height: number;
  thickness: number;
  material: MaterialPresetId;
  color: string;
}

export interface ChannelDraft {
  width: number;
  depth: number;
  thickness: number;
  material: MaterialPresetId;
  color: string;
}

/* ------------------------------------------------------------------ */
/* Project                                                             */
/* ------------------------------------------------------------------ */

export interface CameraState {
  position: Vec3;
  target: Vec3;
}

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string;
}

export interface ProjectData {
  meta: ProjectMeta;
  plot: PlotConfig;
  objects: SceneObject[];
  camera: CameraState;
  settings: SceneSettings;
  schemaVersion: number;
}

/** Snapshot used by the undo / redo history. */
export interface SceneSnapshot {
  objects: SceneObject[];
  plot: PlotConfig;
}

/* ------------------------------------------------------------------ */
/* Asset catalog                                                       */
/* ------------------------------------------------------------------ */

export interface AssetDefinition {
  id: string;
  name: string;
  category: AssetCategory;
  kind: AssetKind;
  description: string;
  dimensions: Dimensions;
  material: MaterialPresetId;
  color: string;
  params: ObjectParams;
  /** Search keywords (Persian + English). */
  keywords: string[];
}

/* ------------------------------------------------------------------ */
/* Utility                                                             */
/* ------------------------------------------------------------------ */

export type Nullable<T> = T | null;
