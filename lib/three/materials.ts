import * as THREE from "three";
import type { MaterialPresetId } from "@/types";

export interface MaterialAppearance {
  color: string;
  roughness: number;
  metalness: number;
  opacity: number;
  transparent: boolean;
  flatShading: boolean;
  /** Procedural texture style applied by `useProceduralTexture`. */
  texture: "none" | "noise" | "speckle" | "planks" | "bricks";
  textureScale: number;
  emissive: string;
  emissiveIntensity: number;
}

const PRESETS: Record<MaterialPresetId, MaterialAppearance> = {
  stucco: { color: "#e8e2d6", roughness: 0.85, metalness: 0, opacity: 1, transparent: false, flatShading: false, texture: "noise", textureScale: 6, emissive: "#000000", emissiveIntensity: 0 },
  stone: { color: "#9c9489", roughness: 0.95, metalness: 0, opacity: 1, transparent: false, flatShading: true, texture: "speckle", textureScale: 5, emissive: "#000000", emissiveIntensity: 0 },
  brick: { color: "#a1563f", roughness: 0.9, metalness: 0, opacity: 1, transparent: false, flatShading: false, texture: "bricks", textureScale: 8, emissive: "#000000", emissiveIntensity: 0 },
  concrete: { color: "#b8b8b3", roughness: 0.9, metalness: 0, opacity: 1, transparent: false, flatShading: false, texture: "noise", textureScale: 4, emissive: "#000000", emissiveIntensity: 0 },
  wood: { color: "#a9744c", roughness: 0.7, metalness: 0, opacity: 1, transparent: false, flatShading: false, texture: "planks", textureScale: 6, emissive: "#000000", emissiveIntensity: 0 },
  darkWood: { color: "#6d452c", roughness: 0.65, metalness: 0, opacity: 1, transparent: false, flatShading: false, texture: "planks", textureScale: 6, emissive: "#000000", emissiveIntensity: 0 },
  metal: { color: "#5a6068", roughness: 0.35, metalness: 0.85, opacity: 1, transparent: false, flatShading: false, texture: "none", textureScale: 1, emissive: "#000000", emissiveIntensity: 0 },
  glass: { color: "#bfd8e6", roughness: 0.08, metalness: 0.1, opacity: 0.28, transparent: true, flatShading: false, texture: "none", textureScale: 1, emissive: "#000000", emissiveIntensity: 0 },
  marble: { color: "#eceae4", roughness: 0.25, metalness: 0.05, opacity: 1, transparent: false, flatShading: false, texture: "noise", textureScale: 3, emissive: "#000000", emissiveIntensity: 0 },
  tile: { color: "#c9c2b6", roughness: 0.5, metalness: 0, opacity: 1, transparent: false, flatShading: false, texture: "bricks", textureScale: 10, emissive: "#000000", emissiveIntensity: 0 },
  gravel: { color: "#b0a289", roughness: 1, metalness: 0, opacity: 1, transparent: false, flatShading: true, texture: "speckle", textureScale: 12, emissive: "#000000", emissiveIntensity: 0 },
  foliage: { color: "#4d7a3c", roughness: 0.85, metalness: 0, opacity: 1, transparent: false, flatShading: true, texture: "none", textureScale: 1, emissive: "#000000", emissiveIntensity: 0 },
  trunk: { color: "#6b4f36", roughness: 0.95, metalness: 0, opacity: 1, transparent: false, flatShading: true, texture: "noise", textureScale: 8, emissive: "#000000", emissiveIntensity: 0 },
  water: { color: "#2e7fa8", roughness: 0.12, metalness: 0.55, opacity: 0.82, transparent: true, flatShading: false, texture: "none", textureScale: 1, emissive: "#000000", emissiveIntensity: 0 },
  grass: { color: "#5d8a44", roughness: 1, metalness: 0, opacity: 1, transparent: false, flatShading: true, texture: "speckle", textureScale: 10, emissive: "#000000", emissiveIntensity: 0 },
};

export function getMaterialAppearance(preset: MaterialPresetId, color?: string): MaterialAppearance {
  const base = PRESETS[preset] ?? PRESETS.concrete;
  return color ? { ...base, color } : base;
}

export const MATERIAL_LABELS: Record<MaterialPresetId, string> = {
  stucco: "سفیدکاری",
  stone: "سنگ",
  brick: "آجر",
  concrete: "بتن",
  wood: "چوب",
  darkWood: "چوب تیره",
  metal: "فلز",
  glass: "شیشه",
  marble: "مرمر",
  tile: "کاشی",
  gravel: "شن",
  foliage: "برگ درختان",
  trunk: "تنه درخت",
  water: "آب",
  grass: "چمن",
};

/* ------------------------------------------------------------------ */
/* Procedural textures                                                 */
/* ------------------------------------------------------------------ */

const textureCache = new Map<string, THREE.Texture>();

function makeCanvasTexture(key: string, draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.Texture {
  const cached = textureCache.get(key);
  if (cached) return cached;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, texture);
  return texture;
}

/** Neutral grayscale detail texture tinted by the material color. */
export function getProceduralTexture(style: MaterialAppearance["texture"]): THREE.Texture | null {
  if (typeof document === "undefined" || style === "none") return null;
  switch (style) {
    case "noise":
      return makeCanvasTexture("noise", (ctx, size) => {
        ctx.fillStyle = "#808080";
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 900; i += 1) {
          const v = 110 + Math.floor(Math.random() * 60);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
        }
      });
    case "speckle":
      return makeCanvasTexture("speckle", (ctx, size) => {
        ctx.fillStyle = "#7c7c7c";
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 500; i += 1) {
          const v = 90 + Math.floor(Math.random() * 110);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.beginPath();
          ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    case "planks":
      return makeCanvasTexture("planks", (ctx, size) => {
        ctx.fillStyle = "#8a8a8a";
        ctx.fillRect(0, 0, size, size);
        const plank = size / 4;
        for (let i = 0; i < 4; i += 1) {
          const v = 118 + (i % 2) * 18;
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, i * plank, size, plank - 2);
          ctx.strokeStyle = "rgb(70,70,70)";
          ctx.beginPath();
          ctx.moveTo(0, i * plank + plank - 1);
          ctx.lineTo(size, i * plank + plank - 1);
          ctx.stroke();
        }
      });
    case "bricks":
      return makeCanvasTexture("bricks", (ctx, size) => {
        ctx.fillStyle = "#6f6f6f";
        ctx.fillRect(0, 0, size, size);
        const rows = 6;
        const bh = size / rows;
        for (let r = 0; r < rows; r += 1) {
          const offset = r % 2 === 0 ? 0 : -size / 8;
          for (let x = offset; x < size; x += size / 4) {
            const v = 120 + ((r + x) % 3) * 12;
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(x + 1, r * bh + 1, size / 4 - 2, bh - 2);
          }
        }
      });
    default:
      return null;
  }
}

/** Scrolling normal-ish texture used to fake water movement. */
export function createWaterTexture(): THREE.Texture {
  return makeCanvasTexture("water", (ctx, size) => {
    ctx.fillStyle = "#8080ff";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 4 + Math.random() * 12;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, "rgba(160,160,255,0.5)");
      gradient.addColorStop(1, "rgba(128,128,255,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
