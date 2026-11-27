"use client";

import type { ObjectViewProps } from "@/features/viewport/objects/BuildingView";
import { ObjectMaterial } from "@/features/viewport/materials/ObjectMaterial";

interface Post {
  x: number;
  z: number;
}

function cornerPosts(w: number, l: number): Post[] {
  return [
    { x: w / 2 - 0.18, z: l / 2 - 0.18 },
    { x: -w / 2 + 0.18, z: l / 2 - 0.18 },
    { x: w / 2 - 0.18, z: -l / 2 + 0.18 },
    { x: -w / 2 + 0.18, z: -l / 2 + 0.18 },
  ];
}

function Gazebo({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;
  const style = object.params.style ?? "wooden";
  const roofStyle = object.params.roofStyle ?? "pitched";
  const isGlass = style === "glass";
  const isMetal = style === "metal";
  const posts = cornerPosts(w, l);
  const postHeight = h * 0.72;

  return (
    <group>
      {/* base slab */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.4, 0.2, l + 0.4]} />
        <ObjectMaterial preset={isMetal ? "concrete" : "stone"} color="#b6afa2" tile={2} />
      </mesh>
      {/* floor */}
      <mesh position={[0, 0.23, 0]} receiveShadow>
        <boxGeometry args={[w, 0.07, l]} />
        <ObjectMaterial preset={isMetal ? "concrete" : "wood"} color={isMetal ? "#9d9a92" : "#9c6c46"} tile={2} />
      </mesh>
      {/* posts */}
      {posts.map((post, i) => (
        <mesh key={i} position={[post.x, 0.26 + postHeight / 2, post.z]} castShadow receiveShadow>
          {isMetal ? (
            <boxGeometry args={[0.14, postHeight, 0.14]} />
          ) : (
            <cylinderGeometry args={[0.11, 0.13, postHeight, 10]} />
          )}
          <ObjectMaterial preset={isMetal ? "metal" : "wood"} color={object.color} tile={1.5} />
        </mesh>
      ))}
      {/* railings or glass panels */}
      {[
        { pos: [0, 0.26 + 0.5, l / 2 - 0.18] as [number, number, number], size: [w - 0.36, 0.9, 0.06] as [number, number, number] },
        { pos: [0, 0.26 + 0.5, -l / 2 + 0.18] as [number, number, number], size: [w - 0.36, 0.9, 0.06] as [number, number, number] },
        { pos: [w / 2 - 0.18, 0.26 + 0.5, 0] as [number, number, number], size: [0.06, 0.9, l - 0.36] as [number, number, number] },
      ].map((panel, i) => (
        <mesh key={i} position={panel.pos} castShadow receiveShadow>
          <boxGeometry args={panel.size} />
          {isGlass ? (
            <ObjectMaterial preset="glass" color="#c8dde8" opacity={0.25} roughness={0.08} />
          ) : (
            <ObjectMaterial preset={isMetal ? "metal" : "wood"} color={isMetal ? "#4c5259" : "#8a5f3c"} tile={1.5} />
          )}
        </mesh>
      ))}
      {/* top beams */}
      {[l / 2 - 0.18, -l / 2 + 0.18].map((z, i) => (
        <mesh key={`beam-${i}`} position={[0, 0.26 + postHeight + 0.1, z]} castShadow>
          <boxGeometry args={[w + 0.3, 0.2, 0.18]} />
          <ObjectMaterial preset={isMetal ? "metal" : "wood"} color={isMetal ? "#4c5259" : "#6d452c"} tile={1.5} />
        </mesh>
      ))}
      {/* roof */}
      {roofStyle === "pitched" && (
        <mesh position={[0, 0.26 + postHeight + 0.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
          <coneGeometry args={[Math.max(w, l) * 0.78, Math.min(w, l) * 0.34, 4]} />
          <ObjectMaterial preset={isMetal ? "metal" : "tile"} color={isMetal ? "#5a6068" : "#8d4f3c"} tile={2} />
        </mesh>
      )}
      {roofStyle === "flat" && (
        <mesh position={[0, 0.26 + postHeight + 0.26, 0]} castShadow receiveShadow>
          <boxGeometry args={[w + 0.55, 0.16, l + 0.55]} />
          <ObjectMaterial preset={isGlass ? "glass" : "concrete"} color={isGlass ? "#cfe0e8" : "#b8b3a6"} opacity={isGlass ? 0.35 : undefined} tile={2} />
        </mesh>
      )}
      {roofStyle === "dome" && (
        <mesh position={[0, 0.26 + postHeight + 0.18, 0]} castShadow receiveShadow>
          <sphereGeometry args={[Math.min(w, l) * 0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <ObjectMaterial preset="metal" color={object.color} tile={2} />
        </mesh>
      )}
      {/* interior bench */}
      <mesh position={[0, 0.55, -l / 2 + 0.62]} castShadow>
        <boxGeometry args={[w * 0.55, 0.1, 0.45]} />
        <ObjectMaterial preset="wood" color="#9c6c46" tile={1.5} />
      </mesh>
    </group>
  );
}

function Pergola({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;
  const posts = cornerPosts(w, l);

  return (
    <group>
      {/* deck */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[w + 0.3, 0.14, l + 0.3]} />
        <ObjectMaterial preset="wood" color="#9c6c46" tile={2} />
      </mesh>
      {posts.map((post, i) => (
        <mesh key={i} position={[post.x, 0.14 + (h - 0.4) / 2, post.z]} castShadow receiveShadow>
          <boxGeometry args={[0.18, h - 0.4, 0.18]} />
          <ObjectMaterial preset="wood" color={object.color} tile={1.5} />
        </mesh>
      ))}
      {/* main beams */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, h - 0.18, side * (l / 2 - 0.18)]} castShadow>
          <boxGeometry args={[w + 0.5, 0.22, 0.14]} />
          <ObjectMaterial preset="darkWood" color="#6d452c" tile={1.5} />
        </mesh>
      ))}
      {/* cross slats */}
      {Array.from({ length: Math.floor(w / 0.5) }).map((_, i) => {
        const x = (i - (Math.floor(w / 0.5) - 1) / 2) * 0.5;
        return (
          <mesh key={`slat-${i}`} position={[x, h - 0.02, 0]} castShadow>
            <boxGeometry args={[0.1, 0.1, l + 0.5]} />
            <ObjectMaterial preset="wood" color={object.color} tile={1.5} />
          </mesh>
        );
      })}
      {/* vine hints */}
      {Array.from({ length: 5 }).map((_, i) => (
        <mesh key={`vine-${i}`} position={[(i - 2) * (w / 5), h + 0.08, (i % 2 === 0 ? 1 : -1) * l * 0.2]} castShadow>
          <icosahedronGeometry args={[0.3, 1]} />
          <meshStandardMaterial color="#4d7a3c" flatShading roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Pavilion({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* marble platform */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.7, 0.36, l + 0.7]} />
        <ObjectMaterial preset="marble" color="#e4e0d6" tile={2} />
      </mesh>
      {/* steps */}
      <mesh position={[0, 0.09, l / 2 + 0.95]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.55, 0.18, 0.9]} />
        <ObjectMaterial preset="marble" color="#d8d3c7" tile={2} />
      </mesh>
      {/* columns */}
      {cornerPosts(w * 0.86, l * 0.86).map((post, i) => (
        <group key={i}>
          <mesh position={[post.x, 0.36 + (h * 0.62) / 2, post.z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.22, 0.26, h * 0.62, 14]} />
            <ObjectMaterial preset="stone" color="#c6bfb1" tile={1.5} />
          </mesh>
          <mesh position={[post.x, 0.42, post.z]} castShadow>
            <boxGeometry args={[0.68, 0.12, 0.68]} />
            <ObjectMaterial preset="stone" color="#b3aa9c" tile={1} />
          </mesh>
        </group>
      ))}
      {/* entablature */}
      <mesh position={[0, 0.36 + h * 0.62 + 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.92, 0.36, l * 0.92]} />
        <ObjectMaterial preset="stone" color="#c6bfb1" tile={1.5} />
      </mesh>
      {/* dome */}
      <mesh position={[0, 0.36 + h * 0.62 + 0.36, 0]} castShadow receiveShadow>
        <sphereGeometry args={[Math.min(w, l) * 0.46, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <ObjectMaterial preset="tile" color="#4f7fa8" tile={2} />
      </mesh>
      <mesh position={[0, 0.36 + h * 0.62 + 0.36 + Math.min(w, l) * 0.46, 0]} castShadow>
        <coneGeometry args={[0.16, 0.55, 10]} />
        <ObjectMaterial preset="metal" color="#b28a3c" />
      </mesh>
    </group>
  );
}

function SeatingArea({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* deck */}
      <mesh position={[0, 0.09, 0]} receiveShadow>
        <boxGeometry args={[w, 0.18, l]} />
        <ObjectMaterial preset="wood" color={object.color} tile={2} />
      </mesh>
      {/* canopy posts + fabric */}
      {cornerPosts(w * 0.92, l * 0.92).map((post, i) => (
        <mesh key={i} position={[post.x, 0.18 + (h - 0.3) / 2, post.z]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, h - 0.3, 8]} />
          <ObjectMaterial preset="metal" color="#4c5259" />
        </mesh>
      ))}
      <mesh position={[0, h - 0.08, 0]} rotation={[0.06, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.96, 0.05, l * 0.96]} />
        <ObjectMaterial preset="stucco" color="#e8e2d4" tile={2} />
      </mesh>
      {/* sofa */}
      <group position={[-w * 0.16, 0.18, -l * 0.22]}>
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w * 0.5, 0.36, 0.75]} />
          <ObjectMaterial preset="stucco" color="#c9bda6" tile={1.5} />
        </mesh>
        <mesh position={[0, 0.52, -0.28]} castShadow>
          <boxGeometry args={[w * 0.5, 0.5, 0.18]} />
          <ObjectMaterial preset="stucco" color="#bfb29a" tile={1.5} />
        </mesh>
      </group>
      {/* low table */}
      <mesh position={[w * 0.12, 0.42, l * 0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.08, 0.6]} />
        <ObjectMaterial preset="darkWood" color="#6d452c" tile={1.5} />
      </mesh>
      <mesh position={[w * 0.12, 0.28, l * 0.1]} castShadow>
        <boxGeometry args={[0.55, 0.28, 0.38]} />
        <ObjectMaterial preset="darkWood" color="#5d3c26" tile={1.5} />
      </mesh>
    </group>
  );
}

function DiningArea({ object }: ObjectViewProps) {
  const w = object.dimensions.width;
  const l = object.dimensions.length;
  const h = object.dimensions.height;

  return (
    <group>
      {/* deck */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[w, 0.14, l]} />
        <ObjectMaterial preset="wood" color={object.color} tile={2} />
      </mesh>
      {/* table */}
      <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.52, 0.07, l * 0.36]} />
        <ObjectMaterial preset="wood" color="#a5774c" tile={1.5} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.16, 0.62, 0.16]} />
        <ObjectMaterial preset="darkWood" color="#6d452c" tile={1.5} />
      </mesh>
      {/* chairs */}
      {[
        [w * 0.34, 0, 0, Math.PI / 2],
        [-w * 0.34, 0, 0, -Math.PI / 2],
        [0, 0, l * 0.3, 0],
        [0, 0, -l * 0.3, Math.PI],
      ].map((chair, i) => (
        <group key={i} position={[chair[0] as number, 0.14, chair[2] as number]} rotation={[0, chair[3] as number, 0]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <boxGeometry args={[0.42, 0.06, 0.42]} />
            <ObjectMaterial preset="wood" color="#a5774c" tile={1} />
          </mesh>
          <mesh position={[0, 0.48, -0.19]} castShadow>
            <boxGeometry args={[0.42, 0.46, 0.05]} />
            <ObjectMaterial preset="wood" color="#a5774c" tile={1} />
          </mesh>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.32, 0.22, 0.32]} />
            <ObjectMaterial preset="darkWood" color="#6d452c" tile={1} />
          </mesh>
        </group>
      ))}
      {/* umbrella */}
      <mesh position={[0, 0.14 + h * 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, h, 10]} />
        <ObjectMaterial preset="metal" color="#4c5259" />
      </mesh>
      <mesh position={[0, h + 0.18, 0]} castShadow receiveShadow>
        <coneGeometry args={[w * 0.42, 0.55, 12]} />
        <ObjectMaterial preset="stucco" color="#c96a4c" tile={1.5} />
      </mesh>
    </group>
  );
}

/** Dispatches gazebos, pergolas, pavilions and open-air structures. */
export function StructureView(props: ObjectViewProps) {
  switch (props.object.kind) {
    case "pergola":
      return <Pergola {...props} />;
    case "pavilion":
      return <Pavilion {...props} />;
    case "seating":
      return <SeatingArea {...props} />;
    case "dining":
      return <DiningArea {...props} />;
    default:
      return <Gazebo {...props} />;
  }
}
