"use client";

import { useEffect, useMemo, useState } from "react";
import { TransformControls } from "@react-three/drei";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { objectRegistry } from "@/features/viewport/controls/objectRegistry";
import { RAD2DEG, DEG2RAD } from "@/lib/utils/math";

const MODE_BY_TOOL = {
  move: "translate",
  rotate: "rotate",
  scale: "scale",
} as const;

/**
 * Transform gizmo for the single selected object. Rendered at scene level so
 * the gizmo never inherits the transformed object's own matrix.
 */
export function TransformGizmo() {
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const activeTool = useEditorStore((state) => state.activeTool);
  const snapToGrid = useEditorStore((state) => state.project?.settings.snapToGrid ?? false);
  const gridSize = useEditorStore((state) => state.project?.settings.gridSize ?? 0.5);
  const [registryVersion, setRegistryVersion] = useState(0);

  useEffect(() => objectRegistry.subscribe(() => setRegistryVersion((v) => v + 1)), []);

  const target = useMemo(() => {
    if (selectedIds.length !== 1) return null;
    return objectRegistry.get(selectedIds[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, registryVersion]);

  const mode = MODE_BY_TOOL[activeTool as keyof typeof MODE_BY_TOOL];
  if (!target || !mode) return null;

  return (
    <TransformControls
      object={target}
      mode={mode}
      translationSnap={snapToGrid ? gridSize : undefined}
      rotationSnap={snapToGrid ? 15 * DEG2RAD : undefined}
      scaleSnap={snapToGrid ? 0.1 : undefined}
      size={0.85}
      onMouseDown={() => {
        const id = selectedIds[0];
        if (id) useEditorStore.getState().beginInteraction(`gizmo:${id}`);
      }}
      onObjectChange={() => {
        const id = selectedIds[0];
        if (!id) return;
        const state = useEditorStore.getState();
        const object = objectRegistry.get(id);
        if (!object) return;
        state.updateObject(
          id,
          {
            position: { x: object.position.x, y: object.position.y, z: object.position.z },
            rotation: {
              x: object.rotation.x * RAD2DEG,
              y: object.rotation.y * RAD2DEG,
              z: object.rotation.z * RAD2DEG,
            },
            scale: { x: object.scale.x, y: object.scale.y, z: object.scale.z },
          },
          { transient: true },
        );
      }}
      onMouseUp={() => {
        useEditorStore.getState().endInteraction();
      }}
    />
  );
}
