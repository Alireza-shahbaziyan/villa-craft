"use client";

import { useMemo } from "react";
import { seededRandom } from "@/lib/utils/math";
import { ObjectMaterial } from "@/features/viewport/materials/ObjectMaterial";
import type { ObjectViewProps } from "@/features/viewport/objects/BuildingView";

interface LightViewProps extends ObjectViewProps {
  /** Real point lights are only added on balanced/high quality. */
  enableRealLights: boolean;
}

function LampPost({ object, enableRealLights }: LightViewProps) {
  const h = object.dimensions.height;
  const lit = object.params.lit ?? true;
  const intensity = object.params.intensity ?? 2;

  return (
    <group>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.21, 0.16, 12]} />
        <ObjectMaterial preset="metal" color={object.color} />
      </mesh>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.055, 0.075, h - 0.1, 10]} />
        <ObjectMaterial preset="metal" color={object.color} />
      </mesh>
      <mesh position={[0, h - 0.02, 0]} castShadow>
        <coneGeometry args={[0.34, 0.3, 12]} />
        <ObjectMaterial preset="metal" color={object.color} />
      </mesh>
      <mesh position={[0, h - 0.26, 0]}>
        <sphereGeometry args={[0.17, 12, 10]} />
        <meshStandardMaterial
          color={lit ? "#fff2cf" : "#d8d4c8"}
          emissive={lit ? "#ffd98a" : "#000000"}
          emissiveIntensity={lit ? 1.6 : 0}
          roughness={0.35}
        />
      </mesh>
      {enableRealLights && object.params.castLight && (
        <pointLight position={[0, h - 0.35, 0]} intensity={intensity * 12} distance={12} decay={2} color="#ffd9a0" castShadow={false} />
      )}
    </group>
  );
}

function GroundLight({ object, enableRealLights }: LightViewProps) {
  const lit = object.params.lit ?? true;
  const intensity = object.params.intensity ?? 1;

  return (
    <group>
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.15, 0.17, 0.09, 14]} />
        <ObjectMaterial preset="metal" color={object.color} />
      </mesh>
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.115, 0.115, 0.02, 14]} />
        <meshStandardMaterial
          color={lit ? "#fff0c4" : "#c8c4ba"}
          emissive={lit ? "#ffd98a" : "#000000"}
          emissiveIntensity={lit ? 1.8 : 0}
          roughness={0.3}
        />
      </mesh>
      {enableRealLights && object.params.castLight && (
        <pointLight position={[0, 0.35, 0]} intensity={intensity * 7} distance={7} decay={2} color="#ffd9a0" />
      )}
    </group>
  );
}

function WallLight({ object, enableRealLights }: LightViewProps) {
  const lit = object.params.lit ?? true;
  const intensity = object.params.intensity ?? 1.4;

  return (
    <group>
      <mesh position={[0, 0, 0]} castShadow>
        <boxGeometry args={[0.12, 0.42, 0.22]} />
        <ObjectMaterial preset="metal" color={object.color} />
      </mesh>
      <mesh position={[0, -0.16, 0.13]}>
        <boxGeometry args={[0.09, 0.05, 0.16]} />
        <meshStandardMaterial
          color={lit ? "#fff0c4" : "#c8c4ba"}
          emissive={lit ? "#ffcf82" : "#000000"}
          emissiveIntensity={lit ? 2 : 0}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.16, 0.13]}>
        <boxGeometry args={[0.09, 0.05, 0.16]} />
        <meshStandardMaterial
          color={lit ? "#fff0c4" : "#c8c4ba"}
          emissive={lit ? "#ffcf82" : "#000000"}
          emissiveIntensity={lit ? 2 : 0}
          roughness={0.3}
        />
      </mesh>
      {enableRealLights && object.params.castLight && (
        <pointLight position={[0, 0, 0.55]} intensity={intensity * 6} distance={6} decay={2} color="#ffd9a0" />
      )}
    </group>
  );
}

function StringLights({ object }: LightViewProps) {
  const w = object.dimensions.width;
  const h = object.dimensions.height;
  const lit = object.params.lit ?? true;

  const bulbs = useMemo(() => {
    const count = 18;
    return Array.from({ length: count }).map((_, i) => {
      const t = i / (count - 1);
      const x = (t - 0.5) * w;
      const sag = Math.sin(t * Math.PI) * h * 0.22;
      return { x, y: h - sag, z: Math.sin(t * Math.PI * 2 + seededRandom(i)) * 0.12 };
    });
  }, [w, h]);

  return (
    <group>
      {/* support poles */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * w / 2, h / 2, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, h, 8]} />
          <ObjectMaterial preset="metal" color={object.color} />
        </mesh>
      ))}
      {/* cable */}
      {bulbs.slice(0, -1).map((bulb, i) => {
        const next = bulbs[i + 1];
        const midX = (bulb.x + next.x) / 2;
        const midY = (bulb.y + next.y) / 2;
        const length = Math.hypot(next.x - bulb.x, next.y - bulb.y);
        const angle = Math.atan2(next.y - bulb.y, next.x - bulb.x);
        return (
          <mesh key={`cable-${i}`} position={[midX, midY, 0]} rotation={[0, 0, angle]}>
            <boxGeometry args={[length, 0.014, 0.014]} />
            <meshStandardMaterial color="#2c2f31" roughness={0.8} />
          </mesh>
        );
      })}
      {/* bulbs */}
      {bulbs.map((bulb, i) => (
        <mesh key={`bulb-${i}`} position={[bulb.x, bulb.y - 0.06, bulb.z]}>
          <sphereGeometry args={[0.055, 8, 6]} />
          <meshStandardMaterial
            color={lit ? "#fff3cf" : "#d8d4c8"}
            emissive={lit ? "#ffd98a" : "#000000"}
            emissiveIntensity={lit ? 2.2 : 0}
            roughness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

export function LightView(props: LightViewProps) {
  switch (props.object.params.style) {
    case "groundLight":
      return <GroundLight {...props} />;
    case "wallLight":
      return <WallLight {...props} />;
    case "stringLights":
      return <StringLights {...props} />;
    default:
      return <LampPost {...props} />;
  }
}
