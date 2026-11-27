"use client";

import { useEffect, useRef, type ReactNode, type CSSProperties } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { createRoot, type Root } from "react-dom/client";

/**
 * Lightweight 3D-anchored HTML label.
 *
 * Replaces drei's <Html>, which creates a dedicated React root per label and
 * unmounts it synchronously inside a layout-effect cleanup — React 19 reports
 * "Attempted to synchronously unmount a root while React was already
 * rendering" for that pattern (drei issue #2867). This implementation:
 *  - shares one DOM layer inside the viewport container,
 *  - updates screen position imperatively every frame (no React re-render),
 *  - defers root disposal to a microtask so unmount never happens mid-commit.
 */

const LAYER_CLASS = "villacraft-label-layer";

function getLabelLayer(canvas: HTMLCanvasElement): HTMLElement {
  const parent = canvas.parentElement ?? document.body;
  let layer = parent.querySelector<HTMLElement>(`:scope > .${LAYER_CLASS}`);
  if (!layer) {
    layer = document.createElement("div");
    layer.className = LAYER_CLASS;
    layer.style.cssText =
      "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;";
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }
    parent.appendChild(layer);
  }
  return layer;
}

export interface Label3DProps {
  /** World-space anchor (meters). */
  position: [number, number, number];
  children: ReactNode;
  /** Center the label on its anchor (like drei's `center`). */
  center?: boolean;
  /** Scale the label with camera distance (drei-style distance factor). */
  distanceFactor?: number;
  /** Extra inline styles on the positioned wrapper. */
  style?: CSSProperties;
  className?: string;
}

const _world = new THREE.Vector3();
const _projected = new THREE.Vector3();
const _cameraDir = new THREE.Vector3();
const _delta = new THREE.Vector3();

export function Label3D({ position, children, center = true, distanceFactor, style, className }: Label3DProps) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const elementRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<Root | null>(null);

  // Mount: create the DOM node + its React root inside the shared layer.
  useEffect(() => {
    const layer = getLabelLayer(gl.domElement);
    const element = document.createElement("div");
    element.style.cssText = "position:absolute;top:0;left:0;will-change:transform;";
    layer.appendChild(element);
    elementRef.current = element;
    const root = createRoot(element);
    rootRef.current = root;

    return () => {
      elementRef.current = null;
      rootRef.current = null;
      if (element.parentElement === layer) layer.removeChild(element);
      // Defer disposal out of the commit phase (see the note at the top).
      queueMicrotask(() => root.unmount());
    };
  }, [gl]);

  // Render the label content whenever it changes.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.render(
      <div className={className} style={style}>
        {children}
      </div>,
    );
  });

  // Project the anchor to screen space every frame.
  useFrame(() => {
    const element = elementRef.current;
    if (!element) return;

    _world.set(position[0], position[1], position[2]);
    _delta.copy(_world).sub(camera.position);
    camera.getWorldDirection(_cameraDir);
    const behind = _delta.angleTo(_cameraDir) > Math.PI / 2;

    if (behind) {
      element.style.display = "none";
      return;
    }
    element.style.display = "";

    _projected.copy(_world).project(camera);
    const x = (_projected.x * 0.5 + 0.5) * size.width;
    const y = (-_projected.y * 0.5 + 0.5) * size.height;

    let scale = 1;
    if (distanceFactor && camera instanceof THREE.PerspectiveCamera) {
      const distance = camera.position.distanceTo(_world);
      const scaleFov = 2 * Math.tan((camera.fov * Math.PI) / 360) * distance;
      scale = scaleFov > 1e-6 ? distanceFactor / scaleFov : 1;
    }

    const translate = center ? "translate(-50%, -50%)" : "";
    element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ${translate} scale(${scale.toFixed(4)})`;
  });

  return null;
}
