"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer, Line, SoftShadows } from "@react-three/drei";
import type { AssetDefinition, ProjectData, SceneObject, Vec3 } from "@/types";
import { DEG2RAD, distanceXZ, formatNumber, polylineLength, snapValue } from "@/lib/utils/math";
import {
  collectPolylineEndpoints,
  findNearestEndpoint,
  resolveCursorPoint,
  worldPolylineLength,
  type CursorSnapResult,
} from "@/lib/utils/polylines";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { createObjectFromAsset } from "@/lib/utils/factory";
import { getAssetById } from "@/features/assets/catalog/assets";
import { Terrain } from "@/features/terrain/components/Terrain";
import { ObjectView } from "@/features/viewport/objects/ObjectView";
import { TransformGizmo } from "@/features/viewport/controls/TransformGizmo";
import { CameraRig } from "@/features/viewport/controls/CameraRig";
import { Label3D } from "@/features/viewport/components/Label3D";
import { registerRenderer } from "@/lib/three/screenshot";

/** Registers the live renderer so UI buttons can capture screenshots. */
function RendererRegistrar() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;

  useEffect(() => {
    registerRenderer({ gl, scene, camera });
    return () => registerRenderer(null);
  }, [gl, scene, camera]);

  return null;
}

/** Handles asset drag-and-drop from the library onto the ground plane. */
function AssetDropHandler() {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const element = gl.domElement;

    const onDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("application/villacraft-asset")) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    };

    const onDrop = (event: DragEvent) => {
      const assetId = event.dataTransfer?.getData("application/villacraft-asset");
      if (!assetId) return;
      event.preventDefault();
      const asset = getAssetById(assetId);
      const project = useEditorStore.getState().project;
      if (!asset || !project) return;

      const rect = element.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -project.plot.elevation);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane, hit)) return;

      const settings = project.settings;
      const position: Vec3 = {
        x: settings.snapToGrid ? snapValue(hit.x, settings.gridSize) : hit.x,
        y: project.plot.elevation,
        z: settings.snapToGrid ? snapValue(hit.z, settings.gridSize) : hit.z,
      };
      placeAsset(asset, position);
    };

    element.addEventListener("dragover", onDragOver);
    element.addEventListener("drop", onDrop);
    return () => {
      element.removeEventListener("dragover", onDragOver);
      element.removeEventListener("drop", onDrop);
    };
  }, [gl, camera]);

  return null;
}

function placeAsset(asset: AssetDefinition, position: Vec3): void {
  const object = createObjectFromAsset(asset, position);
  useEditorStore.getState().addObject(object);
}

/** Preview line, live segment lengths and snap markers while drawing. */
function DrawPreview() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const drawingPoints = useEditorStore((state) => state.drawingPoints);
  const drawingCursor = useEditorStore((state) => state.drawingCursor);
  const objects = useEditorStore((state) => state.project?.objects ?? []);
  const drawingTargetId = useEditorStore((state) => state.drawingTargetId);

  const isDrawing = activeTool === "wall" || activeTool === "channel";
  const points = useMemo(() => {
    if (!isDrawing || drawingPoints.length === 0) return [] as Vec3[];
    return drawingCursor ? [...drawingPoints, drawingCursor] : drawingPoints;
  }, [isDrawing, drawingPoints, drawingCursor]);

  const snapTarget = useMemo(() => {
    if (!isDrawing || !drawingCursor) return null;
    const polylines = collectPolylineEndpoints(objects);
    return findNearestEndpoint(polylines, drawingCursor, 0.05, drawingTargetId ?? undefined);
  }, [isDrawing, drawingCursor, objects, drawingTargetId]);

  const segmentLabels = useMemo(() => {
    const labels: Array<{ mid: [number, number, number]; length: number; preview: boolean }> = [];
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      labels.push({
        mid: [(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.5, (a.z + b.z) / 2],
        length: distanceXZ(a, b),
        preview: i === points.length - 1 && drawingCursor !== null && drawingPoints.length < points.length,
      });
    }
    return labels;
  }, [points, drawingCursor, drawingPoints.length]);

  if (!isDrawing || points.length === 0) return null;
  const color = activeTool === "wall" ? "#e8b64c" : "#4fc3f7";
  const totalLength = worldPolylineLength(points);

  return (
    <group>
      <Line
        points={points.map((p) => [p.x, p.y + 0.16, p.z] as [number, number, number])}
        color={color}
        lineWidth={3}
        dashed={false}
      />
      {drawingPoints.map((point, index) => (
        <mesh key={index} position={[point.x, point.y + 0.16, point.z]}>
          <sphereGeometry args={[index === 0 ? 0.26 : 0.22, 12, 10]} />
          <meshBasicMaterial color={index === 0 ? "#7CFC9B" : color} />
        </mesh>
      ))}
      {/* endpoint snap marker */}
      {snapTarget && (
        <mesh position={[snapTarget.point.x, snapTarget.point.y + 0.3, snapTarget.point.z]}>
          <torusGeometry args={[0.55, 0.08, 10, 24]} />
          <meshBasicMaterial color="#7CFC9B" />
        </mesh>
      )}
      {/* live segment measurements */}
      {segmentLabels.map((label, index) => (
        <Label3D key={index} position={label.mid} distanceFactor={38}>
          <div
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
              label.preview
                ? "border-amber-400/50 bg-amber-500/20 text-amber-100"
                : "border-sky-400/40 bg-[#0f1419]/85 text-sky-200"
            }`}
          >
            {formatNumber(label.length)} م
          </div>
        </Label3D>
      ))}
      {/* total length near the cursor */}
      {drawingCursor && points.length >= 2 && (
        <Label3D position={[drawingCursor.x, drawingCursor.y + 1.1, drawingCursor.z]} distanceFactor={38}>
          <div className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-100 whitespace-nowrap">
            طول کل: {formatNumber(totalLength)} م
          </div>
        </Label3D>
      )}
    </group>
  );
}

/** Floating labels for the current selection (name, size, position). */
function SelectionLabels() {
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const objects = useEditorStore((state) => state.project?.objects ?? []);
  const showMeasurements = useEditorStore((state) => state.project?.settings.showMeasurements ?? true);

  const selected = objects.filter((object) => selectedIds.includes(object.id));
  if (!showMeasurements || selected.length === 0) return null;

  return (
    <group>
      {selected.map((object) => (
        <Label3D
          key={object.id}
          position={[object.position.x, object.position.y + object.dimensions.height * object.scale.y + 1, object.position.z]}
          distanceFactor={46}
        >
          <div className="rounded-md border border-sky-400/40 bg-[#0f1419]/90 px-2.5 py-1 text-right whitespace-nowrap">
            <div className="text-xs font-bold text-sky-200">{object.name}</div>
            <div className="text-[10px] text-slate-300">
              {formatNumber(object.dimensions.width)} × {formatNumber(object.dimensions.length)} ×{" "}
              {formatNumber(object.dimensions.height)} م
            </div>
            <div className="text-[10px] text-slate-400">
              X:{formatNumber(object.position.x)} Y:{formatNumber(object.position.y)} Z:{formatNumber(object.position.z)}
            </div>
            <ObjectExtraMetrics object={object} />
          </div>
        </Label3D>
      ))}
    </group>
  );
}

function ObjectExtraMetrics({ object }: { object: SceneObject }) {
  const points = object.params.points;
  if (points && points.length >= 2) {
    return (
      <div className="text-[10px] text-amber-200">
        طول: {formatNumber(polylineLength(points) * object.scale.x)} م
        {object.kind === "wall" && object.params.hasGate ? " — دارای درب" : ""}
      </div>
    );
  }
  if (object.kind === "building") {
    const area = object.dimensions.width * object.dimensions.length * object.scale.x * object.scale.z;
    return <div className="text-[10px] text-amber-200">زیربنا: {formatNumber(area)} م²</div>;
  }
  return null;
}

function SunAndLights({ project }: { project: ProjectData }) {
  const { settings, plot } = project;
  const bounds = useMemo(() => {
    const outlineX = plot.shape === "polygon" && plot.polygon.length >= 3 ? plot.polygon.map((p) => p.x) : [-plot.width / 2, plot.width / 2];
    const outlineZ = plot.shape === "polygon" && plot.polygon.length >= 3 ? plot.polygon.map((p) => p.z) : [-plot.length / 2, plot.length / 2];
    const maxX = Math.max(...outlineX.map(Math.abs));
    const maxZ = Math.max(...outlineZ.map(Math.abs));
    return Math.max(maxX, maxZ, 10);
  }, [plot]);

  const sunPosition = useMemo(() => {
    const phi = (90 - settings.sunElevation) * DEG2RAD;
    const theta = settings.sunAzimuth * DEG2RAD;
    const distance = bounds * 3;
    return [
      distance * Math.sin(phi) * Math.cos(theta),
      distance * Math.cos(phi),
      distance * Math.sin(phi) * Math.sin(theta),
    ] as [number, number, number];
  }, [settings.sunElevation, settings.sunAzimuth, bounds]);

  return (
    <>
      <ambientLight intensity={settings.ambientIntensity} color="#c6d4e2" />
      <hemisphereLight intensity={0.35} color="#dfe8f2" groundColor="#4a4238" />
      <directionalLight
        position={sunPosition}
        intensity={2.1}
        color="#fff2dd"
        castShadow={settings.shadows}
        shadow-mapSize-width={settings.quality === "high" ? 2048 : 1024}
        shadow-mapSize-height={settings.quality === "high" ? 2048 : 1024}
        shadow-camera-near={1}
        shadow-camera-far={bounds * 6}
        shadow-camera-left={-bounds * 1.35}
        shadow-camera-right={bounds * 1.35}
        shadow-camera-top={bounds * 1.35}
        shadow-camera-bottom={-bounds * 1.35}
        shadow-bias={-0.0004}
      />
    </>
  );
}

function SceneContent({ project }: { project: ProjectData }) {
  const { plot, settings, objects } = project;

  /** Applies endpoint / angle / grid snapping to a raw ground hit. */
  const resolveDrawCursor = (raw: THREE.Vector3): CursorSnapResult => {
    const state = useEditorStore.getState();
    const current = state.project;
    if (!current) {
      return {
        point: { x: raw.x, y: plot.elevation, z: raw.z },
        snappedToEndpoint: null,
        snappedAngle: false,
        snappedGrid: false,
      };
    }
    const previousPoint =
      state.drawingPoints.length > 0 ? state.drawingPoints[state.drawingPoints.length - 1] : null;
    return resolveCursorPoint({
      raw: { x: raw.x, y: plot.elevation, z: raw.z },
      previousPoint,
      snapToPoints: current.settings.snapToPoints,
      snapToAngle: current.settings.snapToAngle,
      snapToGrid: current.settings.snapToGrid,
      gridSize: current.settings.gridSize,
      polylines: collectPolylineEndpoints(current.objects),
      excludeObjectId: state.drawingTargetId ?? undefined,
    });
  };

  const handleGroundPointerDown = (point: THREE.Vector3) => {
    const state = useEditorStore.getState();
    const tool = state.activeTool;

    if (tool === "wall" || tool === "channel") {
      state.addDrawingPoint(resolveDrawCursor(point).point);
      return;
    }
    state.clearSelection();
  };

  const handleGroundPointerMove = (point: THREE.Vector3 | null) => {
    const state = useEditorStore.getState();
    const tool = state.activeTool;
    if (tool !== "wall" && tool !== "channel") return;
    if (!point) {
      state.setDrawingCursor(null);
      return;
    }
    state.setDrawingCursor(resolveDrawCursor(point).point);
  };

  return (
    <>
      <color attach="background" args={["#151a20"]} />
      <fog attach="fog" args={["#151a20", Math.max(140, plot.width * 3), Math.max(420, plot.width * 8)]} />

      {/* procedural studio environment (no network assets) */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[18, 22, -24]} scale={[26, 26, 1]} color="#eaf2ff" />
        <Lightformer form="circle" intensity={1.1} position={[-20, 14, 16]} scale={14} color="#ffe6bd" />
        <Lightformer form="rect" intensity={0.5} position={[0, -8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[50, 50, 1]} color="#2a343e" />
      </Environment>

      <SunAndLights project={project} />
      {settings.quality === "high" && settings.shadows && <SoftShadows size={26} samples={12} focus={0.9} />}

      <Terrain
        plot={plot}
        showGrid={settings.showGrid}
        showMeasurements={settings.showMeasurements}
        gridSize={settings.gridSize}
        onGroundPointerDown={handleGroundPointerDown}
        onGroundPointerMove={handleGroundPointerMove}
      />

      <DrawPreview />

      {objects.map((object) => (
        <ObjectView key={object.id} object={object} enableRealLights={settings.quality !== "performance"} />
      ))}

      <SelectionLabels />
      <TransformGizmo />
      <AssetDropHandler />
      <RendererRegistrar />
      <CameraRig plot={plot} settings={settings} />
    </>
  );
}

export function Scene() {
  const project = useEditorStore((state) => state.project);
  if (!project) return null;
  return <SceneContent project={project} />;
}
