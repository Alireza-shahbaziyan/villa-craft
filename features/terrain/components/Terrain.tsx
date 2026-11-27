"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Grid } from "@react-three/drei";
import type { GroundMaterialId, PlotConfig } from "@/types";
import { getPlotOutline, getPlotBounds } from "@/lib/utils/measurements";
import { formatNumber } from "@/lib/utils/math";
import { getProceduralTexture } from "@/lib/three/materials";
import { Label3D } from "@/features/viewport/components/Label3D";

const GROUND_COLORS: Record<GroundMaterialId, string> = {
  grass: "#5e8a46",
  dryGrass: "#8d9455",
  soil: "#7d6244",
  sand: "#c9b58a",
  stone: "#8f8a80",
  concrete: "#a9a8a2",
};

export interface TerrainProps {
  plot: PlotConfig;
  showGrid: boolean;
  showMeasurements: boolean;
  gridSize: number;
  /** Receives ground clicks (object placement / wall drawing). */
  onGroundPointerDown: (point: THREE.Vector3) => void;
  onGroundPointerMove: (point: THREE.Vector3 | null) => void;
}

/**
 * Ground plane generated from the real-scale plot outline, with metric grid,
 * boundary markers and dimension labels. 1 unit = 1 meter.
 */
export function Terrain({ plot, showGrid, showMeasurements, gridSize, onGroundPointerDown, onGroundPointerMove }: TerrainProps) {
  const outline = useMemo(() => getPlotOutline(plot), [plot]);
  const bounds = useMemo(() => getPlotBounds(plot), [plot]);

  const groundGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    outline.forEach((point, index) => {
      if (index === 0) shape.moveTo(point.x, point.z);
      else shape.lineTo(point.x, point.z);
    });
    shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, [outline]);

  const groundTexture = useMemo(() => {
    const base = getProceduralTexture("speckle");
    if (!base) return null;
    const clone = base.clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(Math.max(2, plot.width / 6), Math.max(2, plot.length / 6));
    clone.needsUpdate = true;
    return clone;
  }, [plot.width, plot.length]);

  const boundarySegments = useMemo(() => {
    const result: Array<{ position: [number, number, number]; size: [number, number, number]; angle: number }> = [];
    for (let i = 0; i < outline.length; i += 1) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.sqrt(dx * dx + dz * dz);
      result.push({
        position: [(a.x + b.x) / 2, 0.06, (a.z + b.z) / 2],
        size: [length, 0.12, 0.12],
        angle: -Math.atan2(dz, dx),
      });
    }
    return result;
  }, [outline]);

  return (
    <group>
      {/* terrain slab with a slight thickness */}
      <mesh
        geometry={groundGeometry}
        position={[0, plot.elevation, 0]}
        receiveShadow
        onPointerDown={(event) => {
          event.stopPropagation();
          onGroundPointerDown(event.point);
        }}
        onPointerMove={(event) => onGroundPointerMove(event.point)}
        onPointerOut={() => onGroundPointerMove(null)}
      >
        <meshStandardMaterial
          color={GROUND_COLORS[plot.groundMaterial]}
          map={groundTexture ?? undefined}
          roughness={0.96}
          metalness={0}
        />
      </mesh>

      {/* soil skirt around the plot for depth */}
      <mesh position={[0, plot.elevation - 0.26, 0]} receiveShadow>
        <boxGeometry args={[Math.max(bounds.maxX - bounds.minX, 0.1) + 0.02, 0.5, Math.max(bounds.maxZ - bounds.minZ, 0.1) + 0.02]} />
        <meshStandardMaterial color="#4c4237" roughness={1} />
      </mesh>

      {showGrid && (
        <Grid
          position={[0, plot.elevation + 0.012, 0]}
          args={[1, 1]}
          cellSize={gridSize}
          cellThickness={0.6}
          cellColor="#7d8a97"
          sectionSize={gridSize * 10}
          sectionThickness={1.1}
          sectionColor="#93a4b3"
          fadeDistance={Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 3.5}
          fadeStrength={1.2}
          infiniteGrid
          followCamera={false}
        />
      )}

      {plot.showBoundaries &&
        boundarySegments.map((segment, index) => (
          <mesh key={index} position={segment.position} rotation={[0, segment.angle, 0]} receiveShadow>
            <boxGeometry args={segment.size} />
            <meshStandardMaterial color="#2f3b44" roughness={0.6} metalness={0.35} />
          </mesh>
        ))}

      {showMeasurements && (
        <>
          {/* width label (south edge) */}
          <Label3D position={[0, plot.elevation + 0.25, bounds.maxZ + 1.6]} distanceFactor={42} className="select-none">
            <div className="rounded border border-sky-500/30 bg-[#0f1419]/85 px-2 py-0.5 text-xs font-semibold text-sky-200 whitespace-nowrap">
              {formatNumber(plot.width)} م
            </div>
          </Label3D>
          {/* length label (east edge) */}
          <Label3D position={[bounds.maxX + 2.2, plot.elevation + 0.25, 0]} distanceFactor={42} className="select-none">
            <div className="rounded border border-sky-500/30 bg-[#0f1419]/85 px-2 py-0.5 text-xs font-semibold text-sky-200 whitespace-nowrap">
              {formatNumber(plot.length)} م
            </div>
          </Label3D>
          {/* corner markers */}
          {outline.map((point, index) => (
            <mesh key={`marker-${index}`} position={[point.x, plot.elevation + 0.25, point.z]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 0.5, 8]} />
              <meshStandardMaterial color="#e2b23c" emissive="#8a6a1c" emissiveIntensity={0.4} roughness={0.5} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}
