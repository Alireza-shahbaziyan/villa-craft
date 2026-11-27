import type { Vec3 } from "@/types";

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function snapValue(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

export function snapVec3(v: Vec3, step: number): Vec3 {
  return { x: snapValue(v.x, step), y: snapValue(v.y, step), z: snapValue(v.z, step) };
}

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function toTuple(v: Vec3): [number, number, number] {
  return [v.x, v.y, v.z];
}

export function distanceXZ(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

/** Angle (radians) of the XZ direction from point a to point b. */
export function angleXZ(a: Vec3, b: Vec3): number {
  return Math.atan2(b.z - a.z, b.x - a.x);
}

/** Total length of a polyline on the XZ plane. */
export function polylineLength(points: Vec3[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distanceXZ(points[i - 1], points[i]);
  }
  return total;
}

/** Shoelace area of a polygon defined on the XZ plane (m²). */
export function polygonArea(points: Vec3[]): number {
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    area += current.x * next.z - next.x * current.z;
  }
  return Math.abs(area) / 2;
}

/** Axis-aligned bounding rectangle of a point set (XZ plane). */
export function boundsXZ(points: Vec3[]): { minX: number; maxX: number; minZ: number; maxZ: number } {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  return { minX, maxX, minZ, maxZ };
}

/** Evenly spaced points along a straight segment (used for fences, slabs, lights). */
export function segmentPoints(a: Vec3, b: Vec3, count: number): Vec3[] {
  const result: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    result.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    });
  }
  return result;
}

export function formatNumber(value: number, digits = 2): string {
  const rounded = Math.round(value * 10 ** digits) / 10 ** digits;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits).replace(/\.?0+$/, "");
}

export function formatMeters(value: number): string {
  return `${formatNumber(value)} م`;
}

export function formatSquareMeters(value: number): string {
  return `${formatNumber(value)} م²`;
}

export function formatAngle(degrees: number): string {
  return `${formatNumber(degrees, 1)}°`;
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Deterministic pseudo-random number in [0, 1) from an integer seed. */
export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
