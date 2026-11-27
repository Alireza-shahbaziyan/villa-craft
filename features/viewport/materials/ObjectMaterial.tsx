"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import type { MaterialPresetId } from "@/types";
import { getMaterialAppearance, getProceduralTexture, createWaterTexture } from "@/lib/three/materials";

export interface ObjectMaterialProps {
  preset: MaterialPresetId;
  color: string;
  /** World-size covered by one texture tile (meters). */
  tile?: number;
  transparent?: boolean;
  opacity?: number;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  flatShading?: boolean;
  side?: THREE.Side;
}

/**
 * Resolves a material preset into a concrete THREE material with a
 * procedural detail texture that stays in sync with the object color.
 */
export function ObjectMaterial({
  preset,
  color,
  tile = 3,
  transparent,
  opacity,
  roughness,
  metalness,
  emissive,
  emissiveIntensity,
  flatShading,
  side,
}: ObjectMaterialProps) {
  const appearance = getMaterialAppearance(preset, color);
  const map = useMemo(() => {
    const base = getProceduralTexture(appearance.texture);
    if (!base) return null;
    const clone = base.clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(Math.max(1, 6 / tile), Math.max(1, 6 / tile));
    clone.needsUpdate = true;
    return clone;
  }, [appearance.texture, tile]);

  const finalOpacity = opacity ?? appearance.opacity;

  return (
    <meshStandardMaterial
      color={appearance.color}
      map={map ?? undefined}
      roughness={roughness ?? appearance.roughness}
      metalness={metalness ?? appearance.metalness}
      opacity={finalOpacity}
      transparent={transparent ?? appearance.transparent}
      flatShading={flatShading ?? appearance.flatShading}
      emissive={emissive ?? appearance.emissive}
      emissiveIntensity={emissiveIntensity ?? appearance.emissiveIntensity}
      side={side ?? THREE.FrontSide}
      depthWrite={finalOpacity >= 1}
    />
  );
}

export interface WaterSurfaceProps {
  color?: string;
  /** Enable animated normal-map scrolling (subtle water movement). */
  animated?: boolean;
  /** Use real-time reflections (quality presets disable this). */
  reflective?: boolean;
  opacity?: number;
  width: number;
  length: number;
  /** Scroll speed multiplier. */
  speed?: number;
}

function useScrollingNormals(width: number, length: number, speed: number, animated: boolean): THREE.Texture {
  const normalMap = useMemo(() => {
    const clone = createWaterTexture().clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(Math.max(1, width / 2), Math.max(1, length / 2));
    clone.needsUpdate = true;
    return clone;
  }, [width, length]);

  useFrame((_, delta) => {
    if (!animated) return;
    normalMap.offset.x = (normalMap.offset.x + delta * 0.03 * speed) % 1;
    normalMap.offset.y = (normalMap.offset.y + delta * 0.018 * speed) % 1;
  });

  return normalMap;
}

/**
 * Water plane with scrolling procedural normals. Reflective water uses
 * MeshReflectorMaterial only when the scene quality allows it.
 */
export function WaterSurface({
  color = "#2e7fa8",
  animated = true,
  reflective = false,
  opacity = 0.82,
  width,
  length,
  speed = 1,
}: WaterSurfaceProps) {
  const normalMap = useScrollingNormals(width, length, speed, animated);
  const shimmerRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (!animated || !shimmerRef.current) return;
    shimmerRef.current.opacity = opacity * (0.96 + Math.sin(performance.now() * 0.0012 * speed) * 0.04);
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width, length]} />
      {reflective ? (
        <MeshReflectorMaterial
          color={color}
          normalMap={normalMap}
          normalScale={[0.25, 0.25]}
          blur={[220, 60]}
          resolution={512}
          mixBlur={1.2}
          mixStrength={22}
          roughness={0.35}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.2}
          metalness={0.5}
          mirror={0.6}
          transparent
          opacity={opacity}
        />
      ) : (
        <meshStandardMaterial
          ref={shimmerRef}
          color={color}
          normalMap={normalMap}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          roughness={0.12}
          metalness={0.55}
          transparent
          opacity={opacity}
        />
      )}
    </mesh>
  );
}
