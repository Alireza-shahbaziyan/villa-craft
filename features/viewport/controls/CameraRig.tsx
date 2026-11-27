"use client";

import { useEffect, useRef, type ComponentRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, PointerLockControls } from "@react-three/drei";
import type { PlotConfig, SceneSettings } from "@/types";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { getPlotBounds } from "@/lib/utils/measurements";
import { clamp } from "@/lib/utils/math";

interface CameraRigProps {
  plot: PlotConfig;
  settings: SceneSettings;
}

/**
 * Camera modes: orbit (default), locked top-down, perspective preset and
 * first-person walk-through with pointer lock + WASD.
 */
export function CameraRig({ plot, settings }: CameraRigProps) {
  const cameraMode = useEditorStore((state) => state.cameraMode);
  const manipulating = useEditorStore((state) => state.manipulating);
  const camera = useThree((state) => state.camera);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);

  const bounds = getPlotBounds(plot);
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const center = new THREE.Vector3((bounds.minX + bounds.maxX) / 2, plot.elevation, (bounds.minZ + bounds.maxZ) / 2);

  // Apply saved camera once when the project is loaded.
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const saved = useEditorStore.getState().project?.camera;
    if (saved) {
      camera.position.set(saved.position.x, saved.position.y, saved.position.z);
      if (controlsRef.current) {
        controlsRef.current.target.set(saved.target.x, saved.target.y, saved.target.z);
        controlsRef.current.update();
      }
    } else {
      camera.position.set(center.x + span * 0.7, plot.elevation + span * 0.55, center.z + span * 0.8);
      if (controlsRef.current) {
        controlsRef.current.target.copy(center);
        controlsRef.current.update();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Camera-mode presets.
  useEffect(() => {
    if (cameraMode === "top") {
      camera.position.set(center.x, plot.elevation + span * 1.35, center.z + 0.01);
    } else if (cameraMode === "perspective") {
      camera.position.set(center.x + span * 0.72, plot.elevation + span * 0.52, center.z + span * 0.82);
    } else if (cameraMode === "firstPerson") {
      camera.position.set(center.x, plot.elevation + 1.7, center.z + span * 0.25);
    }
    if (controlsRef.current && cameraMode !== "firstPerson") {
      controlsRef.current.target.copy(center);
      if (cameraMode === "top") controlsRef.current.maxPolarAngle = 0.42;
      else controlsRef.current.maxPolarAngle = Math.PI / 2 - 0.03;
      controlsRef.current.update();
    }
    camera.updateProjectionMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraMode]);

  const persistCamera = () => {
    const target = controlsRef.current?.target ?? center;
    useEditorStore.getState().setCameraState({
      position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      target: { x: target.x, y: target.y, z: target.z },
    });
  };

  if (cameraMode === "firstPerson") {
    return <FirstPersonRig plot={plot} />;
  }

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      target={[center.x, center.y, center.z]}
      minDistance={2}
      maxDistance={Math.max(320, span * 6)}
      maxPolarAngle={Math.PI / 2 - 0.03}
      autoRotate={settings.autoRotate && !manipulating}
      autoRotateSpeed={0.35}
      /* While an object is being dragged or transformed the camera must not
         rotate or pan; zooming stays available. Controls restore immediately
         when the manipulation ends. */
      enableRotate={!manipulating}
      enablePan={!manipulating}
      enableZoom
      onEnd={persistCamera}
    />
  );
}

function FirstPersonRig({ plot }: { plot: PlotConfig }) {
  const camera = useThree((state) => state.camera);
  const keys = useRef<Record<string, boolean>>({});
  const bounds = getPlotBounds(plot);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      keys.current[event.code] = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys.current[event.code] = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useFrame((_, delta) => {
    const speed = (keys.current["ShiftLeft"] || keys.current["ShiftRight"] ? 12 : 6) * delta;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const movement = new THREE.Vector3();
    if (keys.current["KeyW"] || keys.current["ArrowUp"]) movement.add(forward);
    if (keys.current["KeyS"] || keys.current["ArrowDown"]) movement.sub(forward);
    if (keys.current["KeyD"] || keys.current["ArrowRight"]) movement.add(right);
    if (keys.current["KeyA"] || keys.current["ArrowLeft"]) movement.sub(right);
    if (keys.current["KeyE"]) movement.y += 1;
    if (keys.current["KeyQ"]) movement.y -= 1;

    if (movement.lengthSq() > 0) {
      movement.normalize().multiplyScalar(speed);
      camera.position.add(movement);
    }

    // keep the walker inside the plot and at walking height
    camera.position.x = clamp(camera.position.x, bounds.minX + 0.3, bounds.maxX - 0.3);
    camera.position.z = clamp(camera.position.z, bounds.minZ + 0.3, bounds.maxZ - 0.3);
    camera.position.y = clamp(camera.position.y, plot.elevation + 1.1, plot.elevation + 40);
  });

  return <PointerLockControls makeDefault selector="#viewport-root" />;
}
