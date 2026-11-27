import type { SceneObject, Vec3 } from "@/types";
import { distanceXZ, RAD2DEG, DEG2RAD } from "@/lib/utils/math";

/**
 * Polyline helpers shared by the wall / water-channel drawing tools.
 * All functions work in world space on the XZ plane.
 */

export interface PolylineObjectInfo {
  id: string;
  kind: SceneObject["kind"];
  /** World-space points of the polyline. */
  worldPoints: Vec3[];
}

const POLYLINE_KINDS = new Set<SceneObject["kind"]>(["wall", "waterChannel"]);

export function isPolylineObject(object: SceneObject): boolean {
  return POLYLINE_KINDS.has(object.kind) && (object.params.points?.length ?? 0) >= 2;
}

/** Converts an object's local polyline points into world space. */
export function getWorldPoints(object: SceneObject): Vec3[] {
  const local = object.params.points ?? [];
  const angle = object.rotation.y * DEG2RAD;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return local.map((point) => ({
    x: object.position.x + point.x * cos - point.z * sin,
    y: object.position.y,
    z: object.position.z + point.x * sin + point.z * cos,
  }));
}

/** Converts world-space points into an object's local polyline frame. */
export function toLocalPoints(object: SceneObject, worldPoints: Vec3[]): Vec3[] {
  const angle = -object.rotation.y * DEG2RAD;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return worldPoints.map((point) => {
    const dx = point.x - object.position.x;
    const dz = point.z - object.position.z;
    return {
      x: dx * cos - dz * sin,
      y: 0,
      z: dx * sin + dz * cos,
    };
  });
}

/** Collects all wall / channel polyline endpoints in the scene (world space). */
export function collectPolylineEndpoints(objects: SceneObject[]): PolylineObjectInfo[] {
  const result: PolylineObjectInfo[] = [];
  for (const object of objects) {
    if (!isPolylineObject(object)) continue;
    result.push({ id: object.id, kind: object.kind, worldPoints: getWorldPoints(object) });
  }
  return result;
}

export interface EndpointSnap {
  point: Vec3;
  objectId: string;
  isStart: boolean;
}

/** Finds the closest polyline endpoint within `threshold` meters of a point. */
export function findNearestEndpoint(
  polylines: PolylineObjectInfo[],
  point: Vec3,
  threshold: number,
  excludeObjectId?: string,
): EndpointSnap | null {
  let best: EndpointSnap | null = null;
  let bestDistance = threshold;
  for (const polyline of polylines) {
    if (polyline.id === excludeObjectId) continue;
    const points = polyline.worldPoints;
    for (const candidate of [points[0], points[points.length - 1]]) {
      const distance = distanceXZ(candidate, point);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = { point: { ...candidate }, objectId: polyline.id, isStart: candidate === points[0] };
      }
    }
  }
  return best;
}

export const ANGLE_SNAP_STEP = 45;

/** Snaps the direction of a segment to multiples of 45°, keeping its length. */
export function snapSegmentAngle(from: Vec3, to: Vec3, stepDegrees = ANGLE_SNAP_STEP): Vec3 {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const radius = Math.sqrt(dx * dx + dz * dz);
  if (radius < 1e-6) return { ...to };
  const angle = Math.atan2(dz, dx);
  const step = stepDegrees * DEG2RAD;
  const snapped = Math.round(angle / step) * step;
  return {
    x: from.x + Math.cos(snapped) * radius,
    y: to.y,
    z: from.z + Math.sin(snapped) * radius,
  };
}

/** Snaps a point to the metric grid. */
export function snapPointToGrid(point: Vec3, gridSize: number): Vec3 {
  return {
    x: Math.round(point.x / gridSize) * gridSize,
    y: point.y,
    z: Math.round(point.z / gridSize) * gridSize,
  };
}

/**
 * Resolves the final cursor position for drawing tools:
 * endpoint snapping wins, then angle snapping, then grid snapping.
 */
export interface CursorSnapInput {
  raw: Vec3;
  previousPoint: Vec3 | null;
  snapToPoints: boolean;
  snapToAngle: boolean;
  snapToGrid: boolean;
  gridSize: number;
  polylines: PolylineObjectInfo[];
  excludeObjectId?: string;
}

export interface CursorSnapResult {
  point: Vec3;
  snappedToEndpoint: EndpointSnap | null;
  snappedAngle: boolean;
  snappedGrid: boolean;
}

export function resolveCursorPoint(input: CursorSnapInput): CursorSnapResult {
  if (input.snapToPoints) {
    const endpoint = findNearestEndpoint(input.polylines, input.raw, 0.8, input.excludeObjectId);
    if (endpoint) {
      return {
        point: { ...endpoint.point, y: input.raw.y },
        snappedToEndpoint: endpoint,
        snappedAngle: false,
        snappedGrid: false,
      };
    }
  }

  let point: Vec3 = { ...input.raw };
  let snappedAngle = false;
  let snappedGrid = false;

  if (input.snapToAngle && input.previousPoint) {
    point = snapSegmentAngle(input.previousPoint, point);
    snappedAngle = point.x !== input.raw.x || point.z !== input.raw.z;
  }

  if (input.snapToGrid && input.gridSize > 0) {
    const gridded = snapPointToGrid(point, input.gridSize);
    if (gridded.x !== point.x || gridded.z !== point.z) snappedGrid = true;
    point = gridded;
  }

  return { point, snappedToEndpoint: null, snappedAngle, snappedGrid };
}

/** Total XZ length of a world-space polyline. */
export function worldPolylineLength(points: Vec3[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distanceXZ(points[i - 1], points[i]);
  }
  return total;
}

/** Length of the last segment (for live feedback), 0 when fewer than 2 points. */
export function lastSegmentLength(points: Vec3[]): number {
  if (points.length < 2) return 0;
  return distanceXZ(points[points.length - 2], points[points.length - 1]);
}

/** True when the polyline is effectively closed (first ≈ last point). */
export function isClosedPolyline(points: Vec3[], epsilon = 0.05): boolean {
  if (points.length < 3) return false;
  return distanceXZ(points[0], points[points.length - 1]) <= epsilon;
}

export function angleBetweenDegrees(from: Vec3, to: Vec3): number {
  return Math.atan2(to.z - from.z, to.x - from.x) * RAD2DEG;
}
