"use client";

import type * as THREE from "three";

const registry = new Map<string, THREE.Object3D>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Scene-level registry mapping scene-object ids to their THREE groups. */
export const objectRegistry = {
  register(id: string, object: THREE.Object3D): void {
    registry.set(id, object);
    notify();
  },
  unregister(id: string): void {
    if (registry.delete(id)) notify();
  },
  get(id: string): THREE.Object3D | null {
    return registry.get(id) ?? null;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
