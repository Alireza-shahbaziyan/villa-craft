import type { PlotConfig, SceneObject } from "@/types";
import { createObjectFromAsset } from "@/lib/utils/factory";
import { getAssetById } from "@/features/assets/catalog/assets";
import { getPlotOutline } from "@/lib/utils/measurements";
import { createId } from "@/lib/utils/id";
import { clampDimension } from "@/lib/validators/limits";

function asset(id: string): SceneObject | null {
  const definition = getAssetById(id);
  return definition ? createObjectFromAsset(definition, { x: 0, y: 0, z: 0 }) : null;
}

/**
 * Builds a closed boundary wall that follows the plot outline,
 * with an entrance gate on the longest edge.
 */
export function generateBoundaryWall(plot: PlotConfig): SceneObject[] {
  const wall = asset("concrete-wall");
  if (!wall) return [];
  const outline = getPlotOutline(plot);
  const origin = outline[0];
  const points = outline.map((point) => ({ x: point.x - origin.x, y: 0, z: point.z - origin.z }));
  // close the loop
  points.push({ x: 0, y: 0, z: 0 });

  wall.id = createId("wall");
  wall.name = "دیوار مرزی ملک";
  wall.position = { x: origin.x, y: plot.elevation, z: origin.z };
  wall.params = {
    ...wall.params,
    points,
    thickness: 0.3,
    hasGate: true,
    gateWidth: 4.5,
    style: "solid",
  };
  wall.dimensions = { width: 0.3, length: 20, height: 2.4 };
  return [wall];
}

/**
 * Generates a classic Chahar Bagh (four-part Persian garden) inside the plot:
 * intersecting water channels, a central pond, symmetric paths, lawns in the
 * four quadrants, fountains at the axes and trees lined along the walkways.
 */
export function generateChaharBagh(plot: PlotConfig): SceneObject[] {
  const result: SceneObject[] = [];
  const margin = 3;
  const halfW = Math.max(6, plot.width / 2 - margin);
  const halfL = Math.max(6, plot.length / 2 - margin);
  const y = plot.elevation;

  const addObject = (object: SceneObject | null, name: string, position: { x: number; y: number; z: number }) => {
    if (!object) return;
    object.id = createId(object.kind);
    object.name = name;
    object.position = position;
    result.push(object);
  };

  /* ---- main water channels (the two crossing axes) ---- */
  const channelX = asset("wide-water-channel");
  if (channelX) {
    channelX.position = { x: -halfW, y, z: 0 };
    channelX.params = {
      ...channelX.params,
      points: [
        { x: 0, y: 0, z: 0 },
        { x: halfW * 2, y: 0, z: 0 },
      ],
      width: 1.4,
      depth: 0.35,
    };
    channelX.dimensions = {
      width: clampDimension("waterChannel", "width", 1.4),
      length: clampDimension("waterChannel", "length", halfW * 2),
      height: 0.4,
    };
    addObject(channelX, "آبراه محور اصلی", { x: -halfW, y, z: 0 });
  }
  const channelZ = asset("wide-water-channel");
  if (channelZ) {
    channelZ.position = { x: 0, y, z: -halfL };
    channelZ.params = {
      ...channelZ.params,
      points: [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: halfL * 2 },
      ],
      width: 1.4,
      depth: 0.35,
    };
    channelZ.dimensions = {
      width: clampDimension("waterChannel", "width", 1.4),
      length: clampDimension("waterChannel", "length", halfL * 2),
      height: 0.4,
    };
    addObject(channelZ, "آبراه محور فرعی", { x: 0, y, z: -halfL });
  }

  /* ---- central pond + fountains on the axes ---- */
  addObject(asset("persian-pond"), "حوض مرکزی باغ", { x: 0, y, z: 0 });
  addObject(asset("fountain"), "فواره شمال", { x: 0, y, z: halfL * 0.55 });
  addObject(asset("fountain"), "فواره جنوب", { x: 0, y, z: -halfL * 0.55 });
  addObject(asset("fountain"), "فواره شرق", { x: halfW * 0.55, y, z: 0 });
  addObject(asset("fountain"), "فواره غرب", { x: -halfW * 0.55, y, z: 0 });

  /* ---- four lawns (the four gardens of Chahar Bagh) ---- */
  const lawnWidth = halfW - 4;
  const lawnLength = halfL - 4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lawn = asset("natural-lawn");
      if (!lawn) continue;
      lawn.dimensions = {
        width: clampDimension("grass", "width", lawnWidth),
        length: clampDimension("grass", "length", lawnLength),
        height: 0.16,
      };
      addObject(lawn, `چمن ${sx > 0 ? "شرق" : "غرب"} ${sz > 0 ? "شمال" : "جنوب"}`, {
        x: (sx * halfW) / 2 + sx * 1.2,
        y,
        z: (sz * halfL) / 2 + sz * 1.2,
      });
    }
  }

  /* ---- symmetric walkways along both axes ---- */
  for (const offset of [-2.6, 2.6]) {
    const pathX = asset("stone-path");
    if (pathX) {
      pathX.dimensions = {
        width: clampDimension("path", "width", 1.6),
        length: clampDimension("path", "length", halfW * 2),
        height: 0.1,
      };
      addObject(pathX, "مسیر سنگی شرقی-غربی", { x: -halfW, y, z: offset });
    }
    const pathZ = asset("stone-path");
    if (pathZ) {
      pathZ.dimensions = {
        width: clampDimension("path", "width", 1.6),
        length: clampDimension("path", "length", halfL * 2),
        height: 0.1,
      };
      addObject(pathZ, "مسیر سنگی شمالی-جنوبی", { x: offset, y, z: -halfL });
    }
  }

  /* ---- trees lined along the walkways ---- */
  const spacing = 8;
  const xCount = Math.max(2, Math.floor((halfW * 2) / spacing));
  const zCount = Math.max(2, Math.floor((halfL * 2) / spacing));
  for (let i = 0; i <= xCount; i += 1) {
    const x = -halfW + (i / xCount) * halfW * 2;
    if (Math.abs(x) < 5) continue;
    for (const sz of [-1, 1]) {
      const tree = asset("cypress");
      if (tree) {
        addObject(tree, "سرو", { x, y, z: sz * 4.6 });
      }
    }
  }
  for (let i = 0; i <= zCount; i += 1) {
    const z = -halfL + (i / zCount) * halfL * 2;
    if (Math.abs(z) < 5) continue;
    for (const sx of [-1, 1]) {
      const tree = asset("chenar");
      if (tree) {
        addObject(tree, "چنار", { x: sx * 4.6, y, z });
      }
    }
  }

  return result;
}
