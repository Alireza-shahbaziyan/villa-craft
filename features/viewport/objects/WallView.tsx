"use client";

import { useMemo } from "react";
import type { SceneObject, Vec3 } from "@/types";
import { ObjectMaterial } from "@/features/viewport/materials/ObjectMaterial";
import type { ObjectViewProps } from "@/features/viewport/objects/BuildingView";

interface Segment {
  x: number;
  z: number;
  angle: number;
  length: number;
}

function buildSegments(points: Vec3[]): Segment[] {
  const segments: Segment[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.sqrt(dx * dx + dz * dz);
    if (length < 0.01) continue;
    segments.push({
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      angle: -Math.atan2(dz, dx),
      length,
    });
  }
  return segments;
}

interface WallSegmentProps {
  segment: Segment;
  height: number;
  thickness: number;
  style: string;
  color: string;
  material: SceneObject["material"];
  gap?: { width: number };
}

function SolidWallSegment({ segment, height, thickness, style, color, material, gap }: WallSegmentProps) {
  const gateWidth = gap?.width ?? 0;
  const parts: Array<{ x: number; length: number }> = [];
  if (gateWidth > 0 && segment.length > gateWidth + 1) {
    const leftLength = (segment.length - gateWidth) / 2;
    parts.push({ x: -gateWidth / 2 - leftLength / 2, length: leftLength });
    parts.push({ x: gateWidth / 2 + leftLength / 2, length: leftLength });
  } else {
    parts.push({ x: 0, length: segment.length });
  }

  return (
    <group position={[segment.x, 0, segment.z]} rotation={[0, segment.angle, 0]}>
      {parts.map((part, index) => (
        <group key={index}>
          <mesh position={[part.x, height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[part.length, height, thickness]} />
            <ObjectMaterial preset={material} color={color} tile={2} />
          </mesh>
          {/* cap / coping */}
          <mesh position={[part.x, height + 0.05, 0]} castShadow>
            <boxGeometry args={[part.length + 0.08, 0.1, thickness + 0.1]} />
            <ObjectMaterial preset="concrete" color="#c4bfb4" tile={1.5} />
          </mesh>
          {style === "modernWall" && (
            <mesh position={[part.x, height * 0.72, thickness / 2 + 0.02]} castShadow>
              <boxGeometry args={[part.length, 0.08, 0.05]} />
              <ObjectMaterial preset="concrete" color="#8f8b82" tile={1} />
            </mesh>
          )}
        </group>
      ))}
      {gap && gateWidth > 0 && (
        <group>
          {/* gate posts */}
          <mesh position={[-gateWidth / 2 - 0.14, (height + 0.6) / 2, 0]} castShadow>
            <boxGeometry args={[0.3, height + 0.6, thickness + 0.18]} />
            <ObjectMaterial preset="stone" color="#a49a8b" tile={1.5} />
          </mesh>
          <mesh position={[gateWidth / 2 + 0.14, (height + 0.6) / 2, 0]} castShadow>
            <boxGeometry args={[0.3, height + 0.6, thickness + 0.18]} />
            <ObjectMaterial preset="stone" color="#a49a8b" tile={1.5} />
          </mesh>
          {/* two gate leaves */}
          <mesh position={[-gateWidth / 4, (height - 0.15) / 2, 0]} castShadow>
            <boxGeometry args={[gateWidth / 2 - 0.06, height - 0.15, 0.08]} />
            <ObjectMaterial preset="metal" color="#3f454c" />
          </mesh>
          <mesh position={[gateWidth / 4, (height - 0.15) / 2, 0]} castShadow>
            <boxGeometry args={[gateWidth / 2 - 0.06, height - 0.15, 0.08]} />
            <ObjectMaterial preset="metal" color="#3f454c" />
          </mesh>
        </group>
      )}
    </group>
  );
}

function FenceSegment({ segment, height, thickness, style, color }: WallSegmentProps) {
  const isWood = style === "woodFence";
  const slatWidth = isWood ? 0.12 : 0.04;
  const gapBetween = isWood ? 0.1 : 0.22;
  const step = slatWidth + gapBetween;
  const count = Math.max(2, Math.floor(segment.length / step));
  const posts = Math.max(2, Math.round(segment.length / 2.2));

  return (
    <group position={[segment.x, 0, segment.z]} rotation={[0, segment.angle, 0]}>
      {/* posts */}
      {Array.from({ length: posts }).map((_, i) => {
        const x = (i / (posts - 1) - 0.5) * segment.length;
        return (
          <mesh key={`post-${i}`} position={[x, height / 2, 0]} castShadow>
            <boxGeometry args={[isWood ? 0.12 : 0.08, height, isWood ? 0.12 : 0.08]} />
            <ObjectMaterial preset={isWood ? "darkWood" : "metal"} color={isWood ? "#6d452c" : "#3c4247"} />
          </mesh>
        );
      })}
      {/* rails */}
      {[height * 0.3, height * 0.82].map((y, i) => (
        <mesh key={`rail-${i}`} position={[0, y, isWood ? 0.05 : 0]} castShadow>
          <boxGeometry args={[segment.length, isWood ? 0.09 : 0.05, thickness]} />
          <ObjectMaterial preset={isWood ? "darkWood" : "metal"} color={isWood ? "#6d452c" : "#3c4247"} />
        </mesh>
      ))}
      {/* slats / bars */}
      {Array.from({ length: count }).map((_, i) => {
        const x = (i / (count - 1) - 0.5) * (segment.length - slatWidth);
        return (
          <mesh key={`slat-${i}`} position={[x, height / 2, 0]} castShadow>
            <boxGeometry args={[slatWidth, height - 0.06, isWood ? thickness : 0.02]} />
            <ObjectMaterial preset={isWood ? "wood" : "metal"} color={color} tile={1} />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Walls, fences and gates built from an editable polyline.
 * The polyline lives in object-local space; the object transform moves it.
 */
export function WallView({ object }: ObjectViewProps) {
  const points = useMemo(() => {
    const pts = object.params.points ?? [];
    return pts.length >= 2 ? pts : [{ x: 0, y: 0, z: 0 }, { x: object.dimensions.length, y: 0, z: 0 }];
  }, [object.params.points, object.dimensions.length]);

  const segments = useMemo(() => buildSegments(points), [points]);
  const height = object.dimensions.height;
  const thickness = object.params.thickness ?? object.dimensions.width;
  const style = object.params.style ?? "solid";
  const isFence = style === "woodFence" || style === "metalFence";
  const gateWidth = object.params.hasGate ? object.params.gateWidth ?? 3 : 0;

  return (
    <group>
      {segments.map((segment, index) =>
        isFence ? (
          <FenceSegment
            key={index}
            segment={segment}
            height={height}
            thickness={thickness}
            style={style}
            color={object.color}
            material={object.material}
          />
        ) : (
          <SolidWallSegment
            key={index}
            segment={segment}
            height={height}
            thickness={thickness}
            style={style}
            color={object.color}
            material={object.material}
            gap={index === 0 && gateWidth > 0 ? { width: gateWidth } : undefined}
          />
        ),
      )}
    </group>
  );
}

/** Freestanding entrance gate (kind: "gate"). */
export function GateView({ object }: ObjectViewProps) {
  const width = object.dimensions.width;
  const height = object.dimensions.height;

  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * (width / 2 + 0.25), (height + 0.7) / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.5, height + 0.7, 0.5]} />
            <ObjectMaterial preset="stone" color="#a49a8b" tile={1.5} />
          </mesh>
          <mesh position={[side * (width / 2 + 0.25), height + 0.82, 0]} castShadow>
            <boxGeometry args={[0.66, 0.24, 0.66]} />
            <ObjectMaterial preset="stone" color="#b3aa9c" tile={1} />
          </mesh>
          {/* leaf */}
          <mesh position={[side * width / 4, height / 2, 0]} castShadow>
            <boxGeometry args={[width / 2 - 0.08, height - 0.1, 0.08]} />
            <ObjectMaterial preset="metal" color={object.color} />
          </mesh>
        </group>
      ))}
      {/* decorative arch */}
      <mesh position={[0, height + 0.28, 0]} castShadow>
        <boxGeometry args={[width + 1, 0.32, 0.32]} />
        <ObjectMaterial preset="stone" color="#9d9484" tile={1.5} />
      </mesh>
    </group>
  );
}
