"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { seededRandom } from "@/lib/utils/math";
import { ObjectMaterial } from "@/features/viewport/materials/ObjectMaterial";
import type { ObjectViewProps } from "@/features/viewport/objects/BuildingView";

/* ------------------------------------------------------------------ */
/* Trees                                                               */
/* ------------------------------------------------------------------ */

function Trunk({ height, radius, color = "#6b4f36", lean = 0 }: { height: number; radius: number; color?: string; lean?: number }) {
  return (
    <mesh position={[Math.sin(lean) * height * 0.25, height / 2, 0]} rotation={[0, 0, -lean]} castShadow receiveShadow>
      <cylinderGeometry args={[radius * 0.72, radius, height, 10]} />
      <ObjectMaterial preset="trunk" color={color} tile={1.5} />
    </mesh>
  );
}

function CanopyBlob({ position, radius, color }: { position: [number, number, number]; radius: number; color: string }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <icosahedronGeometry args={[radius, 1]} />
      <meshStandardMaterial color={color} flatShading roughness={0.85} metalness={0} />
    </mesh>
  );
}

export function TreeView({ object }: ObjectViewProps) {
  const style = object.params.style ?? "chenar";
  const variant = object.params.variant ?? 0;
  const h = object.dimensions.height;
  const w = object.dimensions.width;
  const jitter = useMemo(() => seededRandom(variant * 17 + object.id.length), [variant, object.id]);
  const canopyColor = object.color;
  const swayRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    // gentle wind sway on the whole tree
    const group = swayRef.current;
    if (group) {
      group.rotation.z = Math.sin(state.clock.elapsedTime * 0.45 + jitter * 6) * 0.008;
    }
  });

  return (
    <group ref={swayRef}>
      {style === "cypress" && (
        <group>
          <Trunk height={h * 0.22} radius={w * 0.06} />
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, h * (0.24 + i * 0.2), 0]} castShadow receiveShadow>
              <coneGeometry args={[w * (0.52 - i * 0.1), h * 0.38, 10]} />
              <meshStandardMaterial color={canopyColor} flatShading roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {style === "pine" && (
        <group>
          <Trunk height={h * 0.42} radius={w * 0.05} />
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, h * (0.32 + i * 0.18), 0]} castShadow receiveShadow>
              <coneGeometry args={[w * (0.52 - i * 0.1), h * 0.3, 12]} />
              <meshStandardMaterial color={canopyColor} flatShading roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {style === "palm" && (
        <group>
          {Array.from({ length: 7 }).map((_, i) => (
            <mesh key={i} position={[Math.sin(i * 0.22) * h * 0.06, (i + 0.5) * (h * 0.82 / 7), 0]} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.06, w * 0.075, h * 0.82 / 7 + 0.05, 8]} />
              <ObjectMaterial preset="trunk" color="#8a6b48" tile={1} />
            </mesh>
          ))}
          {Array.from({ length: 9 }).map((_, i) => {
            const angle = (i / 9) * Math.PI * 2 + jitter;
            return (
              <group key={`frond-${i}`} position={[Math.sin(0.9) * h * 0.06, h * 0.84, 0]} rotation={[0, angle, 0]}>
                <mesh position={[w * 0.32, -h * 0.03, 0]} rotation={[0, 0, -0.55]} castShadow>
                  <boxGeometry args={[w * 0.72, 0.05, w * 0.2]} />
                  <meshStandardMaterial color={canopyColor} flatShading roughness={0.8} side={THREE.DoubleSide} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {style === "olive" && (
        <group>
          <Trunk height={h * 0.5} radius={w * 0.08} lean={0.22} color="#7d705c" />
          <Trunk height={h * 0.36} radius={w * 0.05} lean={-0.5} color="#7d705c" />
          {[
            { p: [w * 0.12, h * 0.62, 0] as [number, number, number], r: w * 0.3 },
            { p: [-w * 0.2, h * 0.55, w * 0.1] as [number, number, number], r: w * 0.24 },
            { p: [w * 0.05, h * 0.78, -w * 0.12] as [number, number, number], r: w * 0.22 },
          ].map((blob, i) => (
            <mesh key={i} position={blob.p} scale={[1, 0.72, 1]} castShadow receiveShadow>
              <icosahedronGeometry args={[blob.r, 1]} />
              <meshStandardMaterial color={canopyColor} flatShading roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {style === "fruit" && (
        <group>
          <Trunk height={h * 0.45} radius={w * 0.07} />
          {[
            { p: [0, h * 0.62, 0] as [number, number, number], r: w * 0.34 },
            { p: [w * 0.18, h * 0.52, w * 0.1] as [number, number, number], r: w * 0.22 },
            { p: [-w * 0.16, h * 0.55, -w * 0.1] as [number, number, number], r: w * 0.2 },
          ].map((blob, i) => (
            <CanopyBlob key={i} position={blob.p} radius={blob.r} color={canopyColor} />
          ))}
          {Array.from({ length: 10 }).map((_, i) => {
            const a = seededRandom(i + variant * 31) * Math.PI * 2;
            const r = w * (0.2 + seededRandom(i * 7 + variant) * 0.18);
            return (
              <mesh key={`fruit-${i}`} position={[Math.cos(a) * r, h * (0.48 + seededRandom(i * 3) * 0.22), Math.sin(a) * r]} castShadow>
                <sphereGeometry args={[w * 0.035, 6, 6]} />
                <meshStandardMaterial color={i % 2 === 0 ? "#d9622f" : "#e2b23c"} roughness={0.5} />
              </mesh>
            );
          })}
        </group>
      )}

      {(style === "chenar" || style === "oak" || style === "maple") && (
        <group>
          <Trunk height={h * 0.42} radius={style === "oak" ? w * 0.075 : w * 0.06} />
          {style === "oak" && <Trunk height={h * 0.3} radius={w * 0.04} lean={0.6} />}
          {[
            { p: [0, h * 0.62, 0] as [number, number, number], r: w * 0.3 },
            { p: [w * 0.2, h * 0.56, w * 0.14] as [number, number, number], r: w * 0.24 },
            { p: [-w * 0.22, h * 0.58, -w * 0.1] as [number, number, number], r: w * 0.23 },
            { p: [w * 0.04, h * 0.78, -w * 0.16] as [number, number, number], r: w * 0.2 },
            { p: [-w * 0.1, h * 0.72, w * 0.2] as [number, number, number], r: w * 0.19 },
          ].map((blob, i) => (
            <mesh key={i} position={blob.p} scale={[1, 0.85, 1]} castShadow receiveShadow>
              <icosahedronGeometry args={[blob.r, 1]} />
              <meshStandardMaterial
                color={new THREE.Color(canopyColor).offsetHSL((i - 2) * 0.012, 0.02, (i % 2) * 0.03).getStyle()}
                flatShading
                roughness={0.85}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Bushes                                                              */
/* ------------------------------------------------------------------ */

export function BushView({ object }: ObjectViewProps) {
  const style = object.params.style ?? "shrub";
  const w = object.dimensions.width;
  const h = object.dimensions.height;

  const dots = useMemo(() => {
    const result: Array<{ p: [number, number, number]; color: string }> = [];
    const count = style === "rose" ? 12 : style === "jasmine" ? 14 : 0;
    for (let i = 0; i < count; i += 1) {
      const a = seededRandom(i * 13 + object.id.length) * Math.PI * 2;
      const r = w * (0.18 + seededRandom(i * 5) * 0.28);
      result.push({
        p: [Math.cos(a) * r, h * (0.5 + seededRandom(i * 3) * 0.35), Math.sin(a) * r],
        color: style === "rose" ? (i % 3 === 0 ? "#e04a56" : "#d9435a") : "#f4f1e4",
      });
    }
    return result;
  }, [style, w, h, object.id]);

  if (style === "lavender") {
    return (
      <group>
        {Array.from({ length: 14 }).map((_, i) => {
          const a = seededRandom(i * 9 + object.id.length) * Math.PI * 2;
          const r = w * seededRandom(i * 4) * 0.42;
          return (
            <group key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]}>
              <mesh position={[0, h * 0.35, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.02, h * 0.7, 5]} />
                <meshStandardMaterial color="#5f7a42" flatShading roughness={0.9} />
              </mesh>
              <mesh position={[0, h * 0.78, 0]} castShadow>
                <coneGeometry args={[w * 0.06, h * 0.3, 6]} />
                <meshStandardMaterial color="#7b6bb0" flatShading roughness={0.8} />
              </mesh>
            </group>
          );
        })}
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, h * 0.42, 0]} scale={[1, 0.9, 1]} castShadow receiveShadow>
        <icosahedronGeometry args={[w * 0.42, style === "boxwood" ? 1 : 2]} />
        <meshStandardMaterial color={object.color} flatShading={style === "boxwood" || style === "shrub"} roughness={0.85} />
      </mesh>
      {style !== "boxwood" && style !== "shrub" && (
        <mesh position={[w * 0.12, h * 0.62, w * 0.1]} scale={[1, 0.85, 1]} castShadow>
          <icosahedronGeometry args={[w * 0.28, 1]} />
          <meshStandardMaterial color={object.color} flatShading roughness={0.85} />
        </mesh>
      )}
      {dots.map((dot, i) => (
        <mesh key={i} position={dot.p} castShadow>
          <sphereGeometry args={[w * 0.055, 6, 6]} />
          <meshStandardMaterial color={dot.color} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Flowers                                                             */
/* ------------------------------------------------------------------ */

export function FlowerView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const h = object.dimensions.height;
  const count = Math.max(3, object.params.density ?? 7);
  const style = object.params.style ?? "seasonal";
  const palette = useMemo(() => {
    switch (style) {
      case "tulip":
        return ["#d64545", "#e0b13c", "#d94f7a"];
      case "marigold":
        return ["#e0a13c", "#d97f2e", "#e6c24a"];
      default:
        return ["#d9634f", "#c94f8a", "#e0b13c", "#7a5fc0"];
    }
  }, [style]);

  return (
    <group>
      {/* soil patch */}
      <mesh position={[0, 0.015, 0]} receiveShadow>
        <cylinderGeometry args={[w * 0.5, w * 0.5, 0.03, 16]} />
        <ObjectMaterial preset="gravel" color="#6d5238" tile={1} />
      </mesh>
      {Array.from({ length: count }).map((_, i) => {
        const a = seededRandom(i * 11 + object.id.length) * Math.PI * 2;
        const r = w * 0.38 * seededRandom(i * 7 + 3);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const stemH = h * (0.6 + seededRandom(i * 5) * 0.4);
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, stemH / 2, 0]} castShadow>
              <cylinderGeometry args={[0.012, 0.018, stemH, 5]} />
              <meshStandardMaterial color="#4c7c34" roughness={0.9} />
            </mesh>
            <mesh position={[0, stemH + 0.04, 0]} castShadow>
              <sphereGeometry args={[h * 0.075, 8, 6]} />
              <meshStandardMaterial color={palette[i % palette.length]} roughness={0.5} />
            </mesh>
            <mesh position={[0.05, stemH * 0.55, 0]} rotation={[0, 0, -0.6]} castShadow>
              <boxGeometry args={[0.12, 0.02, 0.06]} />
              <meshStandardMaterial color="#4c7c34" roughness={0.9} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Grass (instanced rendering)                                         */
/* ------------------------------------------------------------------ */

export function GrassView({ object }: ObjectViewProps) {
  const w = object.dimensions.width * object.scale.x;
  const l = object.dimensions.length * object.scale.z;
  const h = object.dimensions.height;
  const style = object.params.style ?? "lawn";
  const density = object.params.density ?? 1;

  const bladeCount = Math.min(900, Math.max(60, Math.round(w * l * (style === "lawn" ? 22 : style === "cover" ? 10 : 14) * density)));
  const instancedRef = useRef<THREE.InstancedMesh>(null);

  const bladeData = useMemo(() => {
    const data: Array<{ x: number; z: number; height: number; rotY: number; tilt: number }> = [];
    for (let i = 0; i < bladeCount; i += 1) {
      data.push({
        x: (seededRandom(i * 3 + 1) - 0.5) * w,
        z: (seededRandom(i * 7 + 2) - 0.5) * l,
        height: h * (style === "cover" ? 0.6 : 0.55 + seededRandom(i * 11) * 0.6),
        rotY: seededRandom(i * 13) * Math.PI,
        tilt: (seededRandom(i * 17) - 0.5) * 0.45,
      });
    }
    return data;
  }, [bladeCount, w, l, h, style]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  return (
    <group>
      {/* soil / ground patch */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[w, 0.024, l]} />
        <ObjectMaterial preset="grass" color={object.color} tile={2} />
      </mesh>
      <instancedMesh
        ref={(mesh) => {
          instancedRef.current = mesh;
          if (!mesh) return;
          for (let i = 0; i < bladeData.length; i += 1) {
            const blade = bladeData[i];
            dummy.position.set(blade.x, blade.height / 2 + 0.02, blade.z);
            dummy.rotation.set(blade.tilt, blade.rotY, blade.tilt * 0.6);
            dummy.scale.set(1, blade.height / 0.3, 1);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }}
        args={[undefined, undefined, bladeCount]}
        castShadow={false}
        receiveShadow
      >
        <boxGeometry args={[0.035, 0.3, 0.075]} />
        <meshStandardMaterial color={object.color} flatShading roughness={1} />
      </instancedMesh>
    </group>
  );
}
