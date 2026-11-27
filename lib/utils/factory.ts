import type { AssetDefinition, SceneObject, Vec3 } from "@/types";
import { createId } from "@/lib/utils/id";

/** Builds a concrete scene object instance from a catalog asset. */
export function createObjectFromAsset(asset: AssetDefinition, position: Vec3): SceneObject {
  return {
    id: createId(asset.kind),
    assetId: asset.id,
    kind: asset.kind,
    name: asset.name,
    position: { ...position },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    dimensions: { ...asset.dimensions },
    material: asset.material,
    color: asset.color,
    visible: true,
    locked: false,
    groupId: null,
    params: JSON.parse(JSON.stringify(asset.params)) as SceneObject["params"],
  };
}
