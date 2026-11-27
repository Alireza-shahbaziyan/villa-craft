"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { SceneObject } from "@/types";
import { ObjectMaterial } from "@/features/viewport/materials/ObjectMaterial";

export interface ObjectViewProps {
  object: SceneObject;
}

/**
 * Parametric villa / building geometry: foundation, body, facade windows,
 * entrance, balconies and roof (flat with parapet, pitched prism or dome).
 */
export function BuildingView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = Math.max(object.dimensions.height, 2.4);
  const floors = Math.max(1, object.params.floors ?? 1);
  const style = object.params.buildingStyle ?? "classic";
  const roofStyle = object.params.roofStyle ?? "flat";
  const hasWindows = object.params.hasWindows ?? true;
  const floorHeight = h / floors;

  const glassStyle = style === "glass";
  const modernStyle = style === "modern" || glassStyle;

  const windowLayout = useMemo(() => {
    const result: Array<{ x: number; y: number; z: number; rotY: number; width: number }> = [];
    if (!hasWindows) return result;
    const windowWidth = modernStyle ? 1.6 : 1.3;
    const windowGap = modernStyle ? 2.2 : 2.4;
    const rowsX = Math.max(1, Math.floor((l - 1.6) / windowGap));
    const rowsZ = Math.max(1, Math.floor((w - 1.6) / windowGap));
    for (let floor = 0; floor < floors; floor += 1) {
      const y = floor * floorHeight + floorHeight * 0.55;
      for (let i = 0; i < rowsX; i += 1) {
        const x = (i - (rowsX - 1) / 2) * windowGap;
        result.push({ x, y, z: l / 2 + 0.03, rotY: 0, width: windowWidth });
        result.push({ x, y, z: -l / 2 - 0.03, rotY: 0, width: windowWidth });
      }
      for (let i = 0; i < rowsZ; i += 1) {
        const z = (i - (rowsZ - 1) / 2) * windowGap;
        result.push({ x: w / 2 + 0.03, y, z, rotY: Math.PI / 2, width: windowWidth });
        result.push({ x: -w / 2 - 0.03, y, z, rotY: Math.PI / 2, width: windowWidth });
      }
    }
    return result;
  }, [hasWindows, w, l, floors, floorHeight, modernStyle]);

  const balconyFloors = useMemo(() => {
    const result: number[] = [];
    for (let floor = 1; floor < floors; floor += 1) result.push(floor * floorHeight);
    return result;
  }, [floors, floorHeight]);

  const pitchedRoof = useMemo(() => {
    const overhang = 0.5;
    const peak = Math.min(2.2, Math.max(1.2, Math.min(w, l) * 0.16));
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 - overhang, 0);
    shape.lineTo(w / 2 + overhang, 0);
    shape.lineTo(0, peak);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: l + overhang * 2, bevelEnabled: false });
    geometry.translate(0, 0, -(l / 2 + overhang));
    return geometry;
  }, [w, l]);

  return (
    <group>
      {/* foundation */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.6, 0.24, l + 0.6]} />
        <ObjectMaterial preset="concrete" color="#b3b0a8" tile={3} />
      </mesh>

      {glassStyle ? (
        <group>
          {/* structural floor slabs + glass curtain walls */}
          {Array.from({ length: floors + 1 }).map((_, floor) => (
            <mesh key={`slab-${floor}`} position={[0, floor * floorHeight + 0.24, 0]} castShadow receiveShadow>
              <boxGeometry args={[w + 0.12, 0.22, l + 0.12]} />
              <ObjectMaterial preset="concrete" color={object.color} tile={4} />
            </mesh>
          ))}
          <mesh position={[0, h / 2 + 0.24, 0]} castShadow>
            <boxGeometry args={[w, h, l]} />
            <ObjectMaterial preset="glass" color="#cfe4ef" opacity={0.22} roughness={0.06} metalness={0.15} />
          </mesh>
          {/* mullions */}
          {Array.from({ length: Math.floor(w / 1.8) + 1 }).map((_, i) => {
            const x = (i - Math.floor(w / 1.8) / 2) * 1.8;
            return (
              <mesh key={`mullion-${i}`} position={[x, h / 2 + 0.24, l / 2 + 0.02]} castShadow>
                <boxGeometry args={[0.09, h, 0.12]} />
                <ObjectMaterial preset="metal" color="#4b5157" />
              </mesh>
            );
          })}
          {Array.from({ length: Math.floor(w / 1.8) + 1 }).map((_, i) => {
            const x = (i - Math.floor(w / 1.8) / 2) * 1.8;
            return (
              <mesh key={`mullion-b-${i}`} position={[x, h / 2 + 0.24, -l / 2 - 0.02]} castShadow>
                <boxGeometry args={[0.09, h, 0.12]} />
                <ObjectMaterial preset="metal" color="#4b5157" />
              </mesh>
            );
          })}
        </group>
      ) : (
        <group>
          {/* main body */}
          <mesh position={[0, h / 2 + 0.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, l]} />
            <ObjectMaterial preset={object.material} color={object.color} tile={4} />
          </mesh>
          {/* floor bands */}
          {balconyFloors.map((y) => (
            <mesh key={`band-${y}`} position={[0, y + 0.24, 0]} castShadow>
              <boxGeometry args={[w + 0.25, 0.18, l + 0.25]} />
              <ObjectMaterial preset="concrete" color="#d9d4c8" tile={3} />
            </mesh>
          ))}
          {/* windows: frame + glass */}
          {windowLayout.map((win, index) => (
            <group key={`win-${index}`} position={[win.x, win.y + 0.24, win.z]} rotation={[0, win.rotY, 0]}>
              <mesh castShadow>
                <boxGeometry args={[win.width + 0.16, 1.7, 0.1]} />
                <ObjectMaterial preset="stucco" color={modernStyle ? "#3a3f44" : "#f2eee6"} tile={1} />
              </mesh>
              <mesh position={[0, 0, win.rotY === 0 ? (win.z > 0 ? 0.02 : -0.02) : 0]}>
                <boxGeometry args={[win.width, 1.5, 0.12]} />
                <ObjectMaterial preset="glass" color="#26343d" opacity={0.55} roughness={0.12} />
              </mesh>
            </group>
          ))}
          {/* entrance */}
          <group position={[0, 0.24, l / 2 + 0.04]}>
            <mesh position={[0, 1.15, 0]} castShadow>
              <boxGeometry args={[1.7, 2.3, 0.12]} />
              <ObjectMaterial preset="darkWood" color="#5f3f2a" tile={1.5} />
            </mesh>
            <mesh position={[0, 2.55, 0]} castShadow>
              <boxGeometry args={[2.4, 0.28, 0.5]} />
              <ObjectMaterial preset="concrete" color="#c9c3b6" tile={2} />
            </mesh>
            {/* porch columns */}
            <mesh position={[-1.4, 1.15, 0.9]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 2.3, 10]} />
              <ObjectMaterial preset="stucco" color="#efeae0" tile={1.5} />
            </mesh>
            <mesh position={[1.4, 1.15, 0.9]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 2.3, 10]} />
              <ObjectMaterial preset="stucco" color="#efeae0" tile={1.5} />
            </mesh>
          </group>
        </group>
      )}

      {/* balconies for upper floors */}
      {!glassStyle &&
        balconyFloors.map((y) => (
          <group key={`balcony-${y}`} position={[0, y + 0.35, l / 2 + 0.65]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[w * 0.62, 0.14, 1.3]} />
              <ObjectMaterial preset="concrete" color="#d5cfc2" tile={3} />
            </mesh>
            <mesh position={[0, 0.5, 0.62]} castShadow>
              <boxGeometry args={[w * 0.62, 0.9, 0.08]} />
              <ObjectMaterial preset={modernStyle ? "glass" : "metal"} color={modernStyle ? "#cfe0e8" : "#6b7076"} opacity={modernStyle ? 0.3 : undefined} />
            </mesh>
          </group>
        ))}

      {/* roof */}
      {roofStyle === "pitched" ? (
        <mesh position={[0, h + 0.24, 0]} geometry={pitchedRoof} castShadow receiveShadow>
          <ObjectMaterial preset="tile" color="#8d4f3c" tile={3} />
        </mesh>
      ) : roofStyle === "dome" ? (
        <mesh position={[0, h + 0.24, 0]} castShadow>
          <sphereGeometry args={[Math.min(w, l) * 0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <ObjectMaterial preset="tile" color="#4f7fa8" tile={3} />
        </mesh>
      ) : (
        <group>
          <mesh position={[0, h + 0.36, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.5, 0.24, l + 0.5]} />
            <ObjectMaterial preset="concrete" color="#c8c2b5" tile={3} />
          </mesh>
          {/* parapet */}
          <mesh position={[0, h + 0.78, l / 2 + 0.18]} castShadow>
            <boxGeometry args={[w + 0.5, 0.6, 0.14]} />
            <ObjectMaterial preset="stucco" color={object.color} tile={2} />
          </mesh>
          <mesh position={[0, h + 0.78, -l / 2 - 0.18]} castShadow>
            <boxGeometry args={[w + 0.5, 0.6, 0.14]} />
            <ObjectMaterial preset="stucco" color={object.color} tile={2} />
          </mesh>
          <mesh position={[w / 2 + 0.18, h + 0.78, 0]} castShadow>
            <boxGeometry args={[0.14, 0.6, l + 0.5]} />
            <ObjectMaterial preset="stucco" color={object.color} tile={2} />
          </mesh>
          <mesh position={[-w / 2 - 0.18, h + 0.78, 0]} castShadow>
            <boxGeometry args={[0.14, 0.6, l + 0.5]} />
            <ObjectMaterial preset="stucco" color={object.color} tile={2} />
          </mesh>
          {modernStyle && (
            <mesh position={[0, h + 1.25, 0]} castShadow>
              <boxGeometry args={[w * 0.45, 0.7, l * 0.35]} />
              <ObjectMaterial preset="stucco" color="#e9e4da" tile={2} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
