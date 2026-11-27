import * as THREE from "three";

interface RendererHandle {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
}

let handle: RendererHandle | null = null;

/** Registered by the viewport so UI code can capture the live canvas. */
export function registerRenderer(next: RendererHandle | null): void {
  handle = next;
}

export function hasRenderer(): boolean {
  return handle !== null;
}

export type CaptureView = "current" | "top" | "perspective";

export interface CaptureOptions {
  view?: CaptureView;
  /** Output scale multiplier (1 = current canvas resolution). */
  scale?: number;
  /** Top-view framing: [width, length] of the plot in meters. */
  plotSize?: { width: number; length: number };
}

/**
 * Renders one frame and returns a PNG data URL. Temporarily re-sizes the
 * drawing buffer for high resolution captures and always restores state.
 */
export function captureScreenshot(options: CaptureOptions = {}): string | null {
  if (!handle) return null;
  const { gl, scene, camera } = handle;
  const canvas = gl.domElement;
  const scale = Math.max(0.5, Math.min(2.5, options.scale ?? 1));
  const view = options.view ?? "current";

  const prevWidth = canvas.width;
  const prevHeight = canvas.height;
  const prevAspect = camera.aspect;
  const prevPosition = camera.position.clone();
  const prevQuaternion = camera.quaternion.clone();
  const prevTarget = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);

  try {
    if (view !== "current") {
      const size = options.plotSize ?? { width: 40, length: 40 };
      const span = Math.max(size.width, size.length);
      if (view === "top") {
        camera.position.set(0, span * 1.15, 0.01);
      } else {
        camera.position.set(span * 0.75, span * 0.55, span * 0.85);
      }
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
    }

    if (scale !== 1) {
      gl.setSize(Math.round(prevWidth * scale), Math.round(prevHeight * scale), false);
      camera.aspect = canvas.width / canvas.height;
      camera.updateProjectionMatrix();
    }

    gl.render(scene, camera);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  } finally {
    if (scale !== 1) {
      gl.setSize(prevWidth, prevHeight, false);
    }
    camera.position.copy(prevPosition);
    camera.quaternion.copy(prevQuaternion);
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
    void prevTarget;
  }
}

/** Triggers a browser download for a data URL or JSON string. */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function downloadJson(value: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  URL.revokeObjectURL(url);
}
