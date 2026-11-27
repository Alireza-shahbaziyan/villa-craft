"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { Scene } from "@/features/viewport/components/Scene";

const DPR_BY_QUALITY = {
  performance: [1, 1] as [number, number],
  balanced: [1, 1.5] as [number, number],
  high: [1, 2] as [number, number],
};

/**
 * Main 3D viewport. Rendered only on the client (dynamic import, ssr: false).
 */
export default function Viewport() {
  const quality = useEditorStore((state) => state.project?.settings.quality ?? "balanced");
  const shadows = useEditorStore((state) => state.project?.settings.shadows ?? true);

  return (
    <Canvas
      id="viewport-canvas"
      shadows={shadows && quality !== "performance"}
      dpr={DPR_BY_QUALITY[quality]}
      gl={{
        preserveDrawingBuffer: true,
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      }}
      camera={{ fov: 45, near: 0.1, far: 3000, position: [26, 20, 28] }}
      onPointerMissed={() => {
        const state = useEditorStore.getState();
        if (state.activeTool === "select") state.clearSelection();
      }}
    >
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  );
}
