"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Vec3 } from "@/types";
import { createWaterTexture } from "@/lib/three/materials";
import { ObjectMaterial, WaterSurface } from "@/features/viewport/materials/ObjectMaterial";
import type { ObjectViewProps } from "@/features/viewport/objects/BuildingView";

/* ------------------------------------------------------------------ */
/* Water channels (polyline, Persian garden style)                     */
/* ------------------------------------------------------------------ */

interface ChannelSegment {
  x: number;
  z: number;
  angle: number;
  length: number;
}

function buildSegments(points: Vec3[]): ChannelSegment[] {
  const segments: ChannelSegment[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.sqrt(dx * dx + dz * dz);
    if (length < 0.01) continue;
    segments.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, angle: -Math.atan2(dz, dx), length });
  }
  return segments;
}

export function WaterChannelView({ object }: ObjectViewProps) {
  const points = useMemo(() => {
    const pts = object.params.points ?? [];
    return pts.length >= 2 ? pts : [{ x: 0, y: 0, z: 0 }, { x: object.dimensions.length, y: 0, z: 0 }];
  }, [object.params.points, object.dimensions.length]);

  const segments = useMemo(() => buildSegments(points), [points]);
  const width = object.dimensions.width;
  const depth = object.params.depth ?? 0.35;
  const border = object.params.thickness ?? 0.25;
  const speed = object.params.flowSpeed ?? 1;
  const reflective = object.params.reflective ?? true;

  return (
    <group>
      {segments.map((segment, index) => (
        <group key={index} position={[segment.x, 0, segment.z]} rotation={[0, segment.angle, 0]}>
          {/* channel bed */}
          <mesh position={[0, 0.012, 0]} receiveShadow>
            <boxGeometry args={[segment.length, 0.024, width]} />
            <ObjectMaterial preset="stone" color="#6f6a5f" tile={1.2} />
          </mesh>
          {/* inner walls */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, depth * 0.3, side * (width / 2 - 0.03)]} castShadow receiveShadow>
              <boxGeometry args={[segment.length, depth * 0.62, 0.07]} />
              <ObjectMaterial preset="stone" color="#8d8577" tile={1.2} />
            </mesh>
          ))}
          {/* water surface */}
          <group position={[0, 0.045, 0]}>
            <WaterSurface
              width={segment.length - 0.04}
              length={width - 0.12}
              color="#2e7fa8"
              reflective={reflective && object.params.reflective !== false}
              speed={speed}
              opacity={0.86}
            />
          </group>
          {/* stone borders */}
          {[-1, 1].map((side) => (
            <mesh key={`curb-${side}`} position={[0, 0.11, side * (width / 2 + border / 2 - 0.02)]} castShadow receiveShadow>
              <boxGeometry args={[segment.length + border, 0.22, border + 0.1]} />
              <ObjectMaterial preset="stone" color={object.color} tile={1.5} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Pools                                                               */
/* ------------------------------------------------------------------ */

export function PoolView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const depth = object.params.depth ?? 1.4;
  const reflective = object.params.reflective ?? true;
  const coping = 0.45;

  return (
    <group>
      {/* basin interior (back faces visible from above) */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[w, depth + 0.35, l]} />
        <ObjectMaterial preset="tile" color="#7fc0d8" tile={2} side={THREE.BackSide} />
      </mesh>
      {/* coping frame */}
      {[
        { pos: [0, 0.14, l / 2 + coping / 2] as [number, number, number], size: [w + coping * 2, 0.28, coping] as [number, number, number] },
        { pos: [0, 0.14, -l / 2 - coping / 2] as [number, number, number], size: [w + coping * 2, 0.28, coping] as [number, number, number] },
        { pos: [w / 2 + coping / 2, 0.14, 0] as [number, number, number], size: [coping, 0.28, l] as [number, number, number] },
        { pos: [-w / 2 - coping / 2, 0.14, 0] as [number, number, number], size: [coping, 0.28, l] as [number, number, number] },
      ].map((edge, i) => (
        <mesh key={i} position={edge.pos} castShadow receiveShadow>
          <boxGeometry args={edge.size} />
          <ObjectMaterial preset={object.material} color={object.color} tile={2} />
        </mesh>
      ))}
      {/* water surface */}
      <group position={[0, 0.1, 0]}>
        <WaterSurface width={w - 0.1} length={l - 0.1} color="#2f89b4" reflective={reflective} opacity={0.88} />
      </group>
      {/* ladder */}
      {[-1, 1].map((side) => (
        <mesh key={`rail-${side}`} position={[side * 0.22 + w / 2 - 0.8, 0.45, l / 2 - 0.4]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 1.1, 8]} />
          <ObjectMaterial preset="metal" color="#c8ccd0" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
      {[-0.18, 0.1, 0.38].map((y, i) => (
        <mesh key={`rung-${i}`} position={[w / 2 - 0.8, y + 0.35, l / 2 - 0.4]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.44, 8]} />
          <ObjectMaterial preset="metal" color="#c8ccd0" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

/** Traditional octagonal Persian pond with a small center jet. */
export function PondView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const radius = w / 2;
  const depth = object.params.depth ?? 0.45;

  return (
    <group>
      {/* stone rim */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius + 0.42, radius + 0.5, 0.32, 8]} />
        <ObjectMaterial preset="stone" color={object.color} tile={1.5} />
      </mesh>
      {/* inner basin */}
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius * 0.92, 0.36, 8]} />
        <ObjectMaterial preset="tile" color="#8cb8c4" tile={1.5} side={THREE.BackSide} />
      </mesh>
      {/* water */}
      <group position={[0, 0.28, 0]}>
        <WaterSurface width={radius * 2 - 0.06} length={radius * 2 - 0.06} color="#2e86a8" reflective opacity={0.9} />
      </group>
      {/* center jet */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 0.55, 10]} />
        <ObjectMaterial preset="stone" color="#a49a8b" />
      </mesh>
      <Jet height={Math.max(0.5, depth * 1.6)} radius={0.035} position={[0, 0.75, 0]} />
    </group>
  );
}

export function FountainView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const radius = w / 2;

  return (
    <group>
      {/* base pool */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius + 0.18, 0.32, 16]} />
        <ObjectMaterial preset="stone" color={object.color} tile={1.5} />
      </mesh>
      <mesh position={[0, 0.19, 0]} receiveShadow>
        <cylinderGeometry args={[radius - 0.16, radius - 0.16, 0.3, 16]} />
        <ObjectMaterial preset="tile" color="#79b2c2" tile={1.5} side={THREE.BackSide} />
      </mesh>
      <group position={[0, 0.3, 0]}>
        <WaterSurface width={radius * 2 - 0.34} length={radius * 2 - 0.34} color="#2e86a8" reflective opacity={0.9} />
      </group>
      {/* pedestal */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 0.95, 12]} />
        <ObjectMaterial preset="stone" color="#b0a696" tile={1} />
      </mesh>
      {/* bowls */}
      <mesh position={[0, 1.22, 0]} castShadow>
        <cylinderGeometry args={[0.62, 0.34, 0.16, 16]} />
        <ObjectMaterial preset="stone" color="#a89e8e" tile={1} />
      </mesh>
      <mesh position={[0, 1.36, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.32, 10]} />
        <ObjectMaterial preset="stone" color="#b0a696" tile={1} />
      </mesh>
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.36, 0.18, 0.13, 14]} />
        <ObjectMaterial preset="stone" color="#a89e8e" tile={1} />
      </mesh>
      {/* falling water streams from the top bowl */}
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(angle) * 0.3, 1.42, Math.sin(angle) * 0.3]} castShadow={false}>
            <cylinderGeometry args={[0.022, 0.03, 0.28, 6]} />
            <meshStandardMaterial color="#9fd4e8" transparent opacity={0.55} roughness={0.1} />
          </mesh>
        );
      })}
      <Jet height={1.1} radius={0.045} position={[0, 1.95, 0]} />
    </group>
  );
}

function Jet({ height, radius, position }: { height: number; radius: number; position: [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const pulse = 0.9 + Math.sin(state.clock.elapsedTime * 3.2) * 0.12;
    ref.current.scale.set(1, pulse, 1);
  });
  return (
    <mesh ref={ref} position={position} castShadow={false}>
      <cylinderGeometry args={[radius * 0.7, radius, height, 8]} />
      <meshStandardMaterial color="#bfe6f2" transparent opacity={0.62} roughness={0.08} metalness={0.1} />
    </mesh>
  );
}

export function WaterfallView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* rock wall */}
      <mesh position={[0, h / 2, -l * 0.22]} castShadow receiveShadow>
        <boxGeometry args={[w, h, l * 0.55]} />
        <ObjectMaterial preset="stone" color={object.color} tile={2} />
      </mesh>
      {/* rock ledge */}
      <mesh position={[0, h * 0.98, -l * 0.02]} castShadow>
        <boxGeometry args={[w * 0.8, 0.18, l * 0.34]} />
        <ObjectMaterial preset="stone" color="#8f8677" tile={1.5} />
      </mesh>
      {/* falling water */}
      <FallingWater width={w * 0.62} height={h * 0.94} position={[0, h * 0.48, l * 0.12]} />
      {/* splash pool */}
      <mesh position={[0, 0.14, l * 0.18]} receiveShadow>
        <boxGeometry args={[w * 1.02, 0.28, l * 0.62]} />
        <ObjectMaterial preset="stone" color="#87806f" tile={1.5} />
      </mesh>
      <group position={[0, 0.26, l * 0.18]}>
        <WaterSurface width={w * 0.92} length={l * 0.52} color="#2e7fa8" reflective opacity={0.88} speed={1.6} />
      </group>
    </group>
  );
}

function FallingWater({ width, height, position }: { width: number; height: number; position: [number, number, number] }) {
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const texture = useMemo(() => {
    const clone = createWaterTexture().clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(2, 3);
    clone.needsUpdate = true;
    return clone;
  }, []);

  useFrame((_, delta) => {
    texture.offset.y = (texture.offset.y + delta * 0.6) % 1;
    if (materialRef.current) {
      materialRef.current.opacity = 0.55 + Math.sin(performance.now() * 0.004) * 0.08;
    }
  });

  return (
    <mesh position={position} castShadow={false}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        ref={materialRef}
        color="#bfe6f2"
        normalMap={texture}
        transparent
        opacity={0.6}
        roughness={0.12}
        metalness={0.15}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/** Shallow reflecting pool with a marble frame. */
export function ReflectingPoolView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const frame = 0.32;

  return (
    <group>
      {[
        { pos: [0, 0.09, l / 2 + frame / 2] as [number, number, number], size: [w + frame * 2, 0.18, frame] as [number, number, number] },
        { pos: [0, 0.09, -l / 2 - frame / 2] as [number, number, number], size: [w + frame * 2, 0.18, frame] as [number, number, number] },
        { pos: [w / 2 + frame / 2, 0.09, 0] as [number, number, number], size: [frame, 0.18, l] as [number, number, number] },
        { pos: [-w / 2 - frame / 2, 0.09, 0] as [number, number, number], size: [frame, 0.18, l] as [number, number, number] },
      ].map((edge, i) => (
        <mesh key={i} position={edge.pos} castShadow receiveShadow>
          <boxGeometry args={edge.size} />
          <ObjectMaterial preset="marble" color={object.color} tile={2} />
        </mesh>
      ))}
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <boxGeometry args={[w, 0.05, l]} />
        <ObjectMaterial preset="tile" color="#5d7f8c" tile={2} />
      </mesh>
      <group position={[0, 0.1, 0]}>
        <WaterSurface width={w - 0.04} length={l - 0.04} color="#2a6f92" reflective opacity={0.92} speed={0.3} />
      </group>
    </group>
  );
}
