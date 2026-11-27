import type { PlotConfig, SceneObject, Vec3 } from "@/types";
import { boundsXZ, polygonArea } from "@/lib/utils/math";

export interface PlotBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Effective outline points of the plot (rectangle corners or polygon). */
export function getPlotOutline(plot: PlotConfig): Vec3[] {
  if (plot.shape === "polygon" && plot.polygon.length >= 3) {
    return plot.polygon.map((p) => ({ ...p }));
  }
  const hw = plot.width / 2;
  const hl = plot.length / 2;
  return [
    { x: -hw, y: 0, z: -hl },
    { x: hw, y: 0, z: -hl },
    { x: hw, y: 0, z: hl },
    { x: -hw, y: 0, z: hl },
  ];
}

export function getPlotBounds(plot: PlotConfig): PlotBounds {
  return boundsXZ(getPlotOutline(plot));
}

export function getPlotArea(plot: PlotConfig): number {
  if (plot.shape === "polygon" && plot.polygon.length >= 3) {
    return polygonArea(plot.polygon);
  }
  return plot.width * plot.length;
}

export function clampPositionToPlot(position: Vec3, plot: PlotConfig): Vec3 {
  const bounds = getPlotBounds(plot);
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, position.x)),
    y: position.y,
    z: Math.min(bounds.maxZ, Math.max(bounds.minZ, position.z)),
  };
}

const RECTANGULAR_KINDS = new Set([
  "building",
  "pool",
  "pond",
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
  "grass",
  "light",
]);

/** Approximate ground footprint of an object in m² (for land-use stats). */
export function getObjectFootprint(object: SceneObject): number {
  const { width, length } = object.dimensions;
  if (object.kind === "tree" || object.kind === "bush" || object.kind === "flower") {
    return Math.PI * (width / 2) * (width / 2);
  }
  if (object.kind === "wall" || object.kind === "gate") {
    const points = object.params.points ?? [];
    let total = 0;
    for (let i = 1; i < points.length; i += 1) {
      const dx = points[i].x - points[i - 1].x;
      const dz = points[i].z - points[i - 1].z;
      total += Math.sqrt(dx * dx + dz * dz);
    }
    return total * (object.params.thickness ?? 0.25) * object.scale.x;
  }
  if (object.kind === "waterChannel") {
    const points = object.params.points ?? [];
    let total = 0;
    for (let i = 1; i < points.length; i += 1) {
      const dx = points[i].x - points[i - 1].x;
      const dz = points[i].z - points[i - 1].z;
      total += Math.sqrt(dx * dx + dz * dz);
    }
    return total * width * object.scale.x;
  }
  if (RECTANGULAR_KINDS.has(object.kind)) {
    return width * length * object.scale.x * object.scale.z;
  }
  return width * length;
}

export interface LandUsage {
  plotArea: number;
  occupiedArea: number;
  remainingArea: number;
  objectCount: number;
}

export function computeLandUsage(plot: PlotConfig, objects: SceneObject[]): LandUsage {
  const plotArea = getPlotArea(plot);
  let occupied = 0;
  for (const object of objects) {
    if (!object.visible) continue;
    occupied += getObjectFootprint(object);
  }
  return {
    plotArea,
    occupiedArea: Math.min(occupied, plotArea),
    remainingArea: Math.max(0, plotArea - occupied),
    objectCount: objects.length,
  };
}

/** Distance from a point to the nearest plot boundary edge (meters). */
export function distanceToPlotBoundary(position: Vec3, plot: PlotConfig): number {
  const { minX, maxX, minZ, maxZ } = getPlotBounds(plot);
  return Math.min(
    Math.abs(position.x - minX),
    Math.abs(maxX - position.x),
    Math.abs(position.z - minZ),
    Math.abs(maxZ - position.z),
  );
}
