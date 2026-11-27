import type { AssetKind, ObjectParams, SceneObject, Vec3 } from "@/types";

/**
 * Realistic physical limits (in meters) for every scene-object category.
 * Linear objects (walls, channels, paths) may legitimately span hundreds of
 * meters along their length; bounded structures are capped at plot scale.
 */

export interface Range {
  min: number;
  max: number;
}

export interface DimensionLimits {
  width: Range;
  length: Range;
  height: Range;
}

const LINEAR_LIMITS: DimensionLimits = {
  width: { min: 0.02, max: 50 },
  length: { min: 0.1, max: 5000 },
  height: { min: 0.05, max: 50 },
};

const STRUCTURE_LIMITS: DimensionLimits = {
  width: { min: 0.1, max: 500 },
  length: { min: 0.1, max: 500 },
  height: { min: 0.1, max: 200 },
};

const VEGETATION_LIMITS: DimensionLimits = {
  width: { min: 0.05, max: 100 },
  length: { min: 0.05, max: 100 },
  height: { min: 0.02, max: 100 },
};

/** Ground cover (grass patches) may span a whole plot area. */
const GROUND_COVER_LIMITS: DimensionLimits = {
  width: { min: 0.1, max: 500 },
  length: { min: 0.1, max: 500 },
  height: { min: 0.01, max: 5 },
};

const FIXTURE_LIMITS: DimensionLimits = {
  width: { min: 0.02, max: 100 },
  length: { min: 0.02, max: 100 },
  height: { min: 0.02, max: 100 },
};

const LINEAR_KINDS = new Set<AssetKind>(["wall", "gate", "waterChannel", "path"]);
const VEGETATION_KINDS = new Set<AssetKind>(["tree", "bush", "flower"]);

export function getDimensionLimits(kind: AssetKind): DimensionLimits {
  if (LINEAR_KINDS.has(kind)) return LINEAR_LIMITS;
  if (kind === "grass") return GROUND_COVER_LIMITS;
  if (VEGETATION_KINDS.has(kind)) return VEGETATION_LIMITS;
  if (kind === "light" || kind === "bench" || kind === "table" || kind === "bbq") return FIXTURE_LIMITS;
  return STRUCTURE_LIMITS;
}

/** Absolute sanity ceiling regardless of category (guards against garbage). */
export const ABSOLUTE_MAX_DIMENSION = 10000;

export function clampDimension(kind: AssetKind, field: keyof DimensionLimits, value: number): number {
  const range = getDimensionLimits(kind)[field];
  return Math.min(range.max, Math.max(range.min, value));
}

/* ------------------------------------------------------------------ */
/* Parameter limits (mirror the Zod schema, shared with the inspector) */
/* ------------------------------------------------------------------ */

export const PARAM_LIMITS = {
  thickness: { min: 0.05, max: 5 },
  channelWidth: { min: 0.2, max: 50 },
  depth: { min: 0.05, max: 10 },
  gateWidth: { min: 0.5, max: 20 },
  floors: { min: 1, max: 20 },
  floorHeight: { min: 2, max: 10 },
  density: { min: 0.1, max: 10 },
  flowSpeed: { min: 0, max: 10 },
  intensity: { min: 0, max: 100 },
  gridSize: { min: 0.1, max: 5 },
} as const;

export function clampParam(value: number, range: Range): number {
  return Math.min(range.max, Math.max(range.min, value));
}

/** Clamps every editable parameter of an object's params bag. */
export function clampObjectParams(kind: AssetKind, params: ObjectParams): ObjectParams {
  const next: ObjectParams = { ...params };
  if (next.thickness !== undefined) next.thickness = clampParam(next.thickness, PARAM_LIMITS.thickness);
  if (next.width !== undefined) next.width = clampParam(next.width, PARAM_LIMITS.channelWidth);
  if (next.depth !== undefined) next.depth = clampParam(next.depth, PARAM_LIMITS.depth);
  if (next.gateWidth !== undefined) next.gateWidth = clampParam(next.gateWidth, PARAM_LIMITS.gateWidth);
  if (next.floors !== undefined) next.floors = Math.round(clampParam(next.floors, PARAM_LIMITS.floors));
  if (next.floorHeight !== undefined) next.floorHeight = clampParam(next.floorHeight, PARAM_LIMITS.floorHeight);
  if (next.density !== undefined) next.density = clampParam(next.density, PARAM_LIMITS.density);
  if (next.flowSpeed !== undefined) next.flowSpeed = clampParam(next.flowSpeed, PARAM_LIMITS.flowSpeed);
  if (next.intensity !== undefined) next.intensity = clampParam(next.intensity, PARAM_LIMITS.intensity);
  if (next.variant !== undefined) next.variant = Math.min(32, Math.max(0, Math.round(next.variant)));
  if (next.points !== undefined) {
    next.points = next.points
      .filter((point): point is Vec3 => typeof point?.x === "number" && typeof point?.z === "number")
      .slice(0, 512)
      .map((point) => ({
        x: Number.isFinite(point.x) ? point.x : 0,
        y: Number.isFinite(point.y ?? 0) ? (point.y ?? 0) : 0,
        z: Number.isFinite(point.z) ? point.z : 0,
      }));
    if (next.points.length < 2) delete next.points;
  }
  void kind;
  return next;
}

/** Clamps an object's dimensions into its category limits. */
export function clampObjectDimensions(object: SceneObject): SceneObject["dimensions"] {
  return {
    width: clampDimension(object.kind, "width", object.dimensions.width),
    length: clampDimension(object.kind, "length", object.dimensions.length),
    height: clampDimension(object.kind, "height", object.dimensions.height),
  };
}
