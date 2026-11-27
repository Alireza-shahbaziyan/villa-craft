"use client";

import { memo, useCallback, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import type { SceneObject, Vec3 } from "@/types";
import { DEG2RAD, snapValue } from "@/lib/utils/math";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { objectRegistry } from "@/features/viewport/controls/objectRegistry";
import { BuildingView } from "@/features/viewport/objects/BuildingView";
import { WallView, GateView } from "@/features/viewport/objects/WallView";
import { TreeView, BushView, FlowerView, GrassView } from "@/features/viewport/objects/VegetationView";
import {
  WaterChannelView,
  PoolView,
  PondView,
  FountainView,
  WaterfallView,
  ReflectingPoolView,
} from "@/features/viewport/objects/WaterView";
import { StructureView } from "@/features/viewport/objects/StructureView";
import { OutdoorView, PathView } from "@/features/viewport/objects/OutdoorView";
import { LightView } from "@/features/viewport/objects/LightView";

interface PointerCaptureHost {
  setPointerCapture(pointerId: number): void;
  releasePointerCapture(pointerId: number): void;
}

/** Pixels the pointer must travel before a press becomes an object drag. */
const DRAG_THRESHOLD_PX = 4;

interface LocalBounds {
  size: [number, number, number];
  center: [number, number, number];
}

function getLocalBounds(object: SceneObject): LocalBounds {
  const points = object.params.points;
  if (points && points.length >= 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of points) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const pad = 0.35;
    return {
      size: [maxX - minX + pad, object.dimensions.height + 0.3, maxZ - minZ + pad],
      center: [(minX + maxX) / 2, object.dimensions.height / 2, (minZ + maxZ) / 2],
    };
  }
  return {
    size: [
      object.dimensions.width + 0.15,
      object.dimensions.height + 0.15,
      object.dimensions.length + 0.15,
    ],
    center: [0, object.dimensions.height / 2, 0],
  };
}

function ObjectContent({ object, enableRealLights }: { object: SceneObject; enableRealLights: boolean }) {
  switch (object.kind) {
    case "building":
      return <BuildingView object={object} />;
    case "wall":
      return <WallView object={object} />;
    case "gate":
      return <GateView object={object} />;
    case "tree":
      return <TreeView object={object} />;
    case "bush":
      return <BushView object={object} />;
    case "flower":
      return <FlowerView object={object} />;
    case "grass":
      return <GrassView object={object} />;
    case "waterChannel":
      return <WaterChannelView object={object} />;
    case "pool":
      return <PoolView object={object} />;
    case "pond":
      return <PondView object={object} />;
    case "fountain":
      return <FountainView object={object} />;
    case "waterfall":
      return <WaterfallView object={object} />;
    case "reflectingPool":
      return <ReflectingPoolView object={object} />;
    case "gazebo":
    case "pergola":
    case "pavilion":
    case "seating":
    case "dining":
      return <StructureView object={object} />;
    case "bench":
    case "table":
    case "bbq":
    case "kitchen":
    case "parking":
      return <OutdoorView object={object} />;
    case "path":
      return <PathView object={object} />;
    case "light":
      return <LightView object={object} enableRealLights={enableRealLights} />;
    default:
      return null;
  }
}

interface ObjectViewProps {
  object: SceneObject;
  enableRealLights: boolean;
}

/**
 * One renderable scene object: transform, selection, drag-to-move and
 * kind-specific procedural geometry. Memoized so scene-wide state updates
 * (drawing cursor, camera, settings) never re-render untouched objects.
 */
export const ObjectView = memo(function ObjectView({ object, enableRealLights }: ObjectViewProps) {
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const hoveredId = useEditorStore((state) => state.hoveredId);
  const manipulating = useEditorStore((state) => state.manipulating);
  const selected = selectedIds.includes(object.id);
  const hovered = hoveredId === object.id;

  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const groupRef = useRef<THREE.Group>(null);
  const dragState = useRef<{
    pointerId: number;
    offset: THREE.Vector3;
    planeY: number;
    raycaster: THREE.Raycaster;
    /** Pixel position of the initial press (for the movement threshold). */
    startX: number;
    startY: number;
    /** True once the pointer moved far enough to count as a drag. */
    active: boolean;
  } | null>(null);

  const bounds = useMemo(() => getLocalBounds(object), [object]);

  const registerGroup = useCallback(
    (group: THREE.Group | null) => {
      groupRef.current = group;
      if (group) objectRegistry.register(object.id, group);
      else objectRegistry.unregister(object.id);
    },
    [object.id],
  );

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const state = useEditorStore.getState();
    const project = state.project;
    if (!project) return;

    // Only the primary button grabs objects; middle/right buttons keep
    // panning and context actions available even over an object.
    if (event.nativeEvent.button !== 0) return;

    if (event.nativeEvent.shiftKey || event.nativeEvent.ctrlKey) {
      state.toggleSelect(object.id);
      return;
    }
    // clicking a grouped object selects the whole group
    const groupIds = object.groupId
      ? project.objects.filter((o) => o.groupId === object.groupId).map((o) => o.id)
      : [object.id];
    state.select(groupIds);

    if (object.locked || state.activeTool !== "select") return;
    if (groupIds.length > 1) return;

    const planeY = object.position.y;
    const ndc = pointerToNdc(event.nativeEvent, gl.domElement);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, hit)) return;

    dragState.current = {
      pointerId: event.nativeEvent.pointerId,
      offset: new THREE.Vector3(object.position.x - hit.x, 0, object.position.z - hit.z),
      planeY,
      raycaster,
      startX: event.nativeEvent.clientX,
      startY: event.nativeEvent.clientY,
      active: false,
    };

    // Block camera rotation/pan immediately: pressing an object never orbits.
    // The object itself only starts moving after the drag threshold below,
    // so plain clicks can never nudge it accidentally.
    state.setManipulating(true);

    const host = gl.domElement as unknown as PointerCaptureHost;
    try {
      host.setPointerCapture(event.nativeEvent.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const handlePointerMove = (event: PointerEvent) => {
    const drag = dragState.current;
    const state = useEditorStore.getState();
    if (!drag || !state.project) return;

    if (!drag.active) {
      // Movement threshold: ignore tiny jitters so a click is never a nudge.
      const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (distance < DRAG_THRESHOLD_PX) return;
      drag.active = true;
      state.beginInteraction(`drag:${object.id}`);
      document.body.style.cursor = "grabbing";
    }

    const ndc = pointerToNdc(event, gl.domElement);
    drag.raycaster.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -drag.planeY);
    const hit = new THREE.Vector3();
    if (!drag.raycaster.ray.intersectPlane(plane, hit)) return;

    const settings = state.project.settings;
    let x = hit.x + drag.offset.x;
    let z = hit.z + drag.offset.z;
    if (settings.snapToGrid) {
      x = snapValue(x, settings.gridSize);
      z = snapValue(z, settings.gridSize);
    }
    state.updateObject(
      object.id,
      { position: { x, y: drag.planeY, z } satisfies Vec3 },
      { transient: true },
    );
  };

  const handlePointerUp = () => {
    const drag = dragState.current;
    dragState.current = null;
    const state = useEditorStore.getState();
    if (drag?.active) {
      state.endInteraction();
    } else {
      state.setManipulating(false);
    }
    document.body.style.cursor = "auto";
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("pointercancel", handlePointerUp);
  };

  return (
    <group
      ref={registerGroup}
      position={[object.position.x, object.position.y, object.position.z]}
      rotation={[object.rotation.x * DEG2RAD, object.rotation.y * DEG2RAD, object.rotation.z * DEG2RAD]}
      scale={[object.scale.x, object.scale.y, object.scale.z]}
      visible={object.visible}
      onPointerDown={handlePointerDown}
      onPointerOver={(event) => {
        event.stopPropagation();
        useEditorStore.getState().setHovered(object.id);
        if (!object.locked && useEditorStore.getState().activeTool === "select") {
          document.body.style.cursor = "grab";
        } else {
          document.body.style.cursor = "pointer";
        }
      }}
      onPointerOut={() => {
        useEditorStore.getState().setHovered(null);
        if (!dragState.current) document.body.style.cursor = "auto";
      }}
    >
      <ObjectContent object={object} enableRealLights={enableRealLights} />
      {(selected || hovered) && (
        <mesh position={bounds.center} renderOrder={999}>
          <boxGeometry args={bounds.size} />
          <meshBasicMaterial
            color={selected ? (manipulating ? "#e2b23c" : "#4fa3ff") : "#8fc7ff"}
            wireframe
            transparent
            opacity={selected ? (manipulating ? 0.85 : 0.55) : 0.3}
            depthTest={false}
          />
        </mesh>
      )}
    </group>
  );
});

function pointerToNdc(event: { clientX: number; clientY: number }, element: HTMLCanvasElement): THREE.Vector2 {
  const rect = element.getBoundingClientRect();
  return new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
}
