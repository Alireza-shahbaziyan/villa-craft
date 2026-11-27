"use client";

import { useMemo } from "react";
import { seededRandom } from "@/lib/utils/math";
import { ObjectMaterial } from "@/features/viewport/materials/ObjectMaterial";
import type { ObjectViewProps } from "@/features/viewport/objects/BuildingView";

function Bench({ object }: ObjectViewProps) {
  const w = object.dimensions.width;

  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (w / 2 - 0.16), 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.44, 0.55]} />
          <ObjectMaterial preset="metal" color="#4c5259" />
        </mesh>
      ))}
      {/* seat slats */}
      {[0, 1, 2].map((i) => (
        <mesh key={`seat-${i}`} position={[0, 0.46, (i - 1) * 0.17]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.055, 0.145]} />
          <ObjectMaterial preset="wood" color={object.color} tile={1.2} />
        </mesh>
      ))}
      {/* backrest */}
      {[0, 1].map((i) => (
        <mesh key={`back-${i}`} position={[0, 0.68 + i * 0.17, -0.26]} rotation={[-0.16, 0, 0]} castShadow>
          <boxGeometry args={[w, 0.13, 0.05]} />
          <ObjectMaterial preset="wood" color={object.color} tile={1.2} />
        </mesh>
      ))}
    </group>
  );
}

function GardenTable({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const h = object.dimensions.height;

  return (
    <group>
      {/* round tabletop */}
      <mesh position={[0, h, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[w / 2, w / 2, 0.06, 20]} />
        <ObjectMaterial preset="wood" color={object.color} tile={1.5} />
      </mesh>
      {/* pedestal */}
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.2, h, 12]} />
        <ObjectMaterial preset="metal" color="#4c5259" />
      </mesh>
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.46, 0.07, 14]} />
        <ObjectMaterial preset="metal" color="#454b50" />
      </mesh>
      {/* four chairs */}
      {[0, 1, 2, 3].map((i) => {
        const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const r = w / 2 + 0.42;
        return (
          <group key={i} position={[Math.cos(angle) * r, 0, Math.sin(angle) * r]} rotation={[0, -angle + Math.PI / 2, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[0.42, 0.05, 0.42]} />
              <ObjectMaterial preset="wood" color={object.color} tile={1} />
            </mesh>
            <mesh position={[0, 0.68, -0.19]} castShadow>
              <boxGeometry args={[0.42, 0.42, 0.05]} />
              <ObjectMaterial preset="wood" color={object.color} tile={1} />
            </mesh>
            <mesh position={[0, 0.22, 0]} castShadow>
              <boxGeometry args={[0.3, 0.42, 0.3]} />
              <ObjectMaterial preset="metal" color="#4c5259" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Bbq({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* brick body */}
      <mesh position={[0, h * 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h * 0.9, l]} />
        <ObjectMaterial preset="brick" color={object.color} tile={1.5} />
      </mesh>
      {/* countertop */}
      <mesh position={[0, h * 0.9 + 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.18, 0.1, l + 0.18]} />
        <ObjectMaterial preset="stone" color="#b6ada0" tile={1.5} />
      </mesh>
      {/* grill basin */}
      <mesh position={[0, h * 0.9 + 0.11, 0]} castShadow>
        <boxGeometry args={[w * 0.62, 0.12, l * 0.55]} />
        <ObjectMaterial preset="metal" color="#2e2e2c" roughness={0.5} metalness={0.6} />
      </mesh>
      {/* ember glow */}
      <mesh position={[0, h * 0.9 + 0.17, 0]}>
        <boxGeometry args={[w * 0.55, 0.03, l * 0.45]} />
        <meshStandardMaterial color="#e06a2c" emissive="#e0521c" emissiveIntensity={1.4} roughness={0.6} />
      </mesh>
      {/* chimney */}
      <mesh position={[w * 0.32, h + 0.55, -l * 0.28]} castShadow>
        <boxGeometry args={[0.34, 1.1, 0.34]} />
        <ObjectMaterial preset="brick" color="#8f4b38" tile={1.2} />
      </mesh>
      {/* side counter */}
      <mesh position={[-w * 0.72, h * 0.52, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.42, 0.08, l * 0.85]} />
        <ObjectMaterial preset="wood" color="#8a5f3c" tile={1.2} />
      </mesh>
      <mesh position={[-w * 0.72, h * 0.26, 0]} castShadow>
        <boxGeometry args={[w * 0.3, 0.5, l * 0.7]} />
        <ObjectMaterial preset="concrete" color="#b3aea2" tile={1.2} />
      </mesh>
    </group>
  );
}

function OutdoorKitchen({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* counter run */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.92, l]} />
        <ObjectMaterial preset="concrete" color={object.color} tile={2} />
      </mesh>
      {/* countertop */}
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.12, 0.08, l + 0.12]} />
        <ObjectMaterial preset="marble" color="#dedad0" tile={2} />
      </mesh>
      {/* sink */}
      <mesh position={[-w * 0.28, 0.97, 0]} castShadow>
        <boxGeometry args={[0.62, 0.1, l * 0.62]} />
        <ObjectMaterial preset="metal" color="#8f979d" metalness={0.85} roughness={0.3} />
      </mesh>
      {/* grill */}
      <mesh position={[w * 0.14, 1.02, 0]} castShadow>
        <boxGeometry args={[w * 0.34, 0.16, l * 0.72]} />
        <ObjectMaterial preset="metal" color="#2e2e2c" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[w * 0.14, 1.11, 0]}>
        <boxGeometry args={[w * 0.3, 0.02, l * 0.62]} />
        <meshStandardMaterial color="#d9622f" emissive="#c4491a" emissiveIntensity={0.9} />
      </mesh>
      {/* bar stools */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * w * 0.3, 0.32, l / 2 + 0.75]} castShadow>
          <cylinderGeometry args={[0.17, 0.15, 0.62, 10]} />
          <ObjectMaterial preset="metal" color="#4c5259" />
        </mesh>
      ))}
      {/* roof on posts */}
      {[-1, 1].map((side) => (
        <mesh key={`post-${side}`} position={[side * (w / 2 - 0.15), h / 2 + 0.3, -l / 2 + 0.15]} castShadow>
          <boxGeometry args={[0.12, h - 0.3, 0.12]} />
          <ObjectMaterial preset="metal" color="#4c5259" />
        </mesh>
      ))}
      <mesh position={[0, h + 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.5, 0.12, l + 0.9]} />
        <ObjectMaterial preset="concrete" color="#c4bfb2" tile={2} />
      </mesh>
    </group>
  );
}

function Parking({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* paved pad */}
      <mesh position={[0, 0.045, 0]} receiveShadow>
        <boxGeometry args={[w, 0.09, l]} />
        <ObjectMaterial preset="concrete" color={object.color} tile={2.5} />
      </mesh>
      {/* markings */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (w / 2 - 0.12), 0.095, 0]} receiveShadow>
          <boxGeometry args={[0.1, 0.012, l * 0.86]} />
          <meshStandardMaterial color="#e8e4d8" roughness={0.8} />
        </mesh>
      ))}
      {/* wheel stops */}
      {[-1, 1].map((side) => (
        <mesh key={`stop-${side}`} position={[side * w * 0.22, 0.16, -l / 2 + 0.6]} castShadow>
          <boxGeometry args={[0.16, 0.14, 0.22]} />
          <ObjectMaterial preset="concrete" color="#d9d4c8" tile={1} />
        </mesh>
      ))}
      {/* carport posts + roof */}
      {[
        [-w / 2 + 0.18, -l / 2 + 0.18],
        [w / 2 - 0.18, -l / 2 + 0.18],
        [-w / 2 + 0.18, l / 2 - 0.18],
        [w / 2 - 0.18, l / 2 - 0.18],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, h / 2 + 0.09, z]} castShadow>
          <boxGeometry args={[0.14, h, 0.14]} />
          <ObjectMaterial preset="metal" color="#4c5259" />
        </mesh>
      ))}
      <mesh position={[0, h + 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.35, 0.13, l + 0.35]} />
        <ObjectMaterial preset="concrete" color="#b8b3a6" tile={2} />
      </mesh>
    </group>
  );
}

/** Dispatches benches, tables, BBQ, outdoor kitchens and parking. */
export function OutdoorView(props: ObjectViewProps) {
  switch (props.object.kind) {
    case "bench":
      return <Bench {...props} />;
    case "table":
      return <GardenTable {...props} />;
    case "bbq":
      return <Bbq {...props} />;
    case "kitchen":
      return <OutdoorKitchen {...props} />;
    default:
      return <Parking {...props} />;
  }
}

/* ------------------------------------------------------------------ */
/* Paths & pavements                                                   */
/* ------------------------------------------------------------------ */

export function PathView({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = Math.max(object.dimensions.height, 0.05);
  const style = object.params.style ?? "stone";

  const slabs = useMemo(() => {
    const result: Array<{ x: number; z: number; sx: number; sz: number; rotY: number }> = [];
    if (style === "stone") {
      const cols = Math.max(1, Math.round(w / 0.62));
      const rows = Math.max(1, Math.round(l / 0.62));
      for (let ix = 0; ix < cols; ix += 1) {
        for (let iz = 0; iz < rows; iz += 1) {
          result.push({
            x: (ix - (cols - 1) / 2) * (w / cols),
            z: (iz - (rows - 1) / 2) * (l / rows),
            sx: w / cols - 0.035,
            sz: l / rows - 0.035,
            rotY: 0,
          });
        }
      }
    } else if (style === "stepping") {
      const count = Math.max(2, Math.round(l / 0.75));
      for (let i = 0; i < count; i += 1) {
        result.push({
          x: (seededRandom(i * 7 + object.id.length) - 0.5) * w * 0.45,
          z: (i / (count - 1) - 0.5) * l * 0.92,
          sx: 0.62 + seededRandom(i * 3) * 0.18,
          sz: 0.52 + seededRandom(i * 5) * 0.18,
          rotY: seededRandom(i * 11) * Math.PI,
        });
      }
    } else if (style === "deck") {
      const rows = Math.max(1, Math.round(l / 0.22));
      for (let i = 0; i < rows; i += 1) {
        result.push({ x: 0, z: (i - (rows - 1) / 2) * (l / rows), sx: w, sz: l / rows - 0.03, rotY: 0 });
      }
    }
    return result;
  }, [style, w, l, object.id]);

  return (
    <group>
      {style === "stone" || style === "stepping" ? (
        slabs.map((slab, i) => (
          <mesh key={i} position={[slab.x, h / 2, slab.z]} rotation={[0, slab.rotY, 0]} castShadow receiveShadow>
            <boxGeometry args={[slab.sx, h, slab.sz]} />
            <ObjectMaterial preset={style === "stepping" ? "stone" : object.material} color={object.color} tile={1.5} />
          </mesh>
        ))
      ) : style === "deck" ? (
        slabs.map((plank, i) => (
          <mesh key={i} position={[plank.x, h / 2, plank.z]} castShadow receiveShadow>
            <boxGeometry args={[plank.sx, h, plank.sz]} />
            <ObjectMaterial preset="wood" color={object.color} tile={1.5} />
          </mesh>
        ))
      ) : (
        <group>
          {/* gravel / concrete base */}
          <mesh position={[0, h / 2, 0]} receiveShadow>
            <boxGeometry args={[w, h, l]} />
            <ObjectMaterial preset={style === "gravel" ? "gravel" : "concrete"} color={object.color} tile={2} />
          </mesh>
          {/* edge rails */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * (w / 2 + 0.06), h * 0.75, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.12, h * 1.5, l]} />
              <ObjectMaterial preset="stone" color="#9d948a" tile={2} />
            </mesh>
          ))}
          {style === "concrete" &&
            Array.from({ length: Math.max(1, Math.floor(l / 1.6)) }).map((_, i) => (
              <mesh key={`joint-${i}`} position={[0, h + 0.002, (i - (Math.floor(l / 1.6) - 1) / 2) * 1.6]} receiveShadow>
                <boxGeometry args={[w * 0.98, 0.006, 0.03]} />
                <meshStandardMaterial color="#8e8c85" roughness={0.95} />
              </mesh>
            ))}
        </group>
      )}
    </group>
  );
}
