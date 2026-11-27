/**
 * Store-level smoke test for the VillaCraft editing workflows.
 * Run with: npx tsx scripts/store-smoke.mts
 *
 * Covers the acceptance scenarios that live in application logic:
 * plot creation, object placement/transform, continuous wall & channel
 * drawing (extension, undo, closing, snapping), undo/redo, generators,
 * and project persistence validation (strict + legacy repair).
 */
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { useProjectStore } from "@/features/projects/stores/projectStore";
import { createProjectData } from "@/lib/utils/project";
import { createObjectFromAsset } from "@/lib/utils/factory";
import { getAssetById } from "@/features/assets/catalog/assets";
import { generateBoundaryWall, generateChaharBagh } from "@/features/assets/catalog/generators";
import { computeLandUsage, getPlotArea } from "@/lib/utils/measurements";
import { parseProjectData, SCHEMA_VERSION } from "@/lib/validators/project";
import { polylineLength } from "@/lib/utils/math";
import {
  findNearestEndpoint,
  getWorldPoints,
  isPolylineObject,
  resolveCursorPoint,
  snapSegmentAngle,
  worldPolylineLength,
  collectPolylineEndpoints,
} from "@/lib/utils/polylines";
import type { ProjectData, SceneObject, Vec3 } from "@/types";

let failures = 0;

function check(label: string, condition: boolean, detail = ""): void {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${label} ${detail}`);
  }
}

function assetObject(id: string, position: { x: number; y: number; z: number }): SceneObject {
  const asset = getAssetById(id);
  if (!asset) throw new Error(`missing asset ${id}`);
  return createObjectFromAsset(asset, position);
}

function objects(): SceneObject[] {
  return useEditorStore.getState().project?.objects ?? [];
}

function p(x: number, z: number): Vec3 {
  return { x, y: 0, z };
}

console.log("1. create 30×50 m plot");
const project = createProjectData({
  name: "پروژه آزمایشی",
  width: 30,
  length: 50,
  shape: "rectangle",
  points: [],
  groundMaterial: "grass",
  elevation: 0,
});
useEditorStore.getState().initProject(project);
check("plot area is 1500 m²", getPlotArea(project.plot) === 1500, `${getPlotArea(project.plot)}`);

console.log("2. add 120 m² villa, move + rotate 90°");
useEditorStore.getState().addObject(assetObject("medium-villa", { x: 0, y: 0, z: 0 }));
const villaId = objects()[0].id;
useEditorStore.getState().updateObject(villaId, {
  position: { x: 5, y: 0, z: -3 },
  rotation: { x: 0, y: 90, z: 0 },
});
check("villa placed at (5, -3)", objects()[0].position.x === 5 && objects()[0].position.z === -3);
check("villa rotated 90°", objects()[0].rotation.y === 90);
check("villa footprint is 120 m²", objects()[0].dimensions.width * objects()[0].dimensions.length === 120);

console.log("3. vegetation + gazebos + pool");
useEditorStore.getState().addObjects([
  assetObject("cypress", { x: -8, y: 0, z: 6 }),
  assetObject("cypress", { x: -8, y: 0, z: 12 }),
  assetObject("chenar", { x: 8, y: 0, z: 8 }),
  assetObject("natural-lawn", { x: 0, y: 0, z: 12 }),
  assetObject("wooden-gazebo", { x: -10, y: 0, z: -10 }),
  assetObject("glass-gazebo", { x: 10, y: 0, z: -10 }),
  assetObject("swimming-pool", { x: 0, y: 0, z: -14 }),
]);
check("8 objects in scene", objects().length === 8, `${objects().length}`);

console.log("4. continuous wall drawing (multi-segment)");
useEditorStore.getState().setTool("wall");
useEditorStore.getState().setDraftWall({ height: 2.4, thickness: 0.3, material: "brick", color: "#a3563c" });
useEditorStore.getState().addDrawingPoint(p(-5, 0));
useEditorStore.getState().addDrawingPoint(p(5, 0));
useEditorStore.getState().addDrawingPoint(p(5, 10));
check("3 points registered", useEditorStore.getState().drawingPoints.length === 3);
useEditorStore.getState().removeLastDrawingPoint();
check("undo last segment", useEditorStore.getState().drawingPoints.length === 2);
useEditorStore.getState().addDrawingPoint(p(5, 10));
const wall = useEditorStore.getState().finishDrawing();
check("wall created with 2 segments", wall !== null && (wall.params.points?.length ?? 0) === 3);
check(
  "wall length 20 m and draft params applied",
  wall !== null &&
    Math.abs(polylineLength(wall.params.points ?? []) - 20) < 0.01 &&
    wall.dimensions.height === 2.4 &&
    wall.params.thickness === 0.3 &&
    wall.material === "brick",
);
check("finish clears drawing state", useEditorStore.getState().drawingPoints.length === 0);

console.log("5. extend the wall from its endpoint (shared endpoints)");
const wallId = wall?.id ?? "";
const wallBefore = objects().find((o) => o.id === wallId);
const started = useEditorStore.getState().startExtendDrawing(wallId);
check("extend action seeds the polyline", started && useEditorStore.getState().drawingPoints.length === 3);
check(
  "seeded points match the wall endpoints exactly",
  wallBefore !== undefined &&
    JSON.stringify(useEditorStore.getState().drawingPoints.map((q) => [q.x, q.z])) ===
      JSON.stringify(getWorldPoints(wallBefore).map((q) => [q.x, q.z])),
);
useEditorStore.getState().addDrawingPoint(p(5, 20));
const extended = useEditorStore.getState().finishDrawing();
const wallAfter = objects().find((o) => o.id === wallId);
check("same wall object extended", extended?.id === wallId && wallAfter !== undefined);
check(
  "extended wall has 4 points and 30 m length",
  wallAfter !== undefined &&
    (wallAfter.params.points?.length ?? 0) === 4 &&
    Math.abs(polylineLength(wallAfter.params.points ?? []) - 30) < 0.01,
);
check(
  "first segment endpoint unchanged (exact share)",
  wallAfter !== undefined &&
    wallBefore !== undefined &&
    wallAfter.params.points?.[0].x === wallBefore.params.points?.[0].x &&
    wallAfter.params.points?.[1].x === wallBefore.params.points?.[1].x &&
    wallAfter.params.points?.[1].z === wallBefore.params.points?.[1].z,
);

console.log("6. close a wall polygon");
useEditorStore.getState().setTool("wall");
useEditorStore.getState().addDrawingPoint(p(-20, -20));
useEditorStore.getState().addDrawingPoint(p(-10, -20));
useEditorStore.getState().addDrawingPoint(p(-10, -10));
const closed = useEditorStore.getState().closeDrawing();
const closedPoints = closed?.params.points ?? [];
check(
  "polygon closed back to its first point",
  closed !== null &&
    closedPoints.length === 4 &&
    closedPoints[0].x === closedPoints[closedPoints.length - 1].x &&
    closedPoints[0].z === closedPoints[closedPoints.length - 1].z,
);

console.log("7. water channel drawing with draft width/depth");
useEditorStore.getState().setTool("channel");
useEditorStore.getState().setDraftChannel({ width: 2, depth: 0.5, thickness: 0.3, material: "stone", color: "#8d8577" });
useEditorStore.getState().addDrawingPoint(p(-12, 30));
useEditorStore.getState().addDrawingPoint(p(0, 30));
useEditorStore.getState().addDrawingPoint(p(12, 36));
const channel = useEditorStore.getState().finishDrawing();
check(
  "channel geometry + width/depth",
  channel !== null &&
    channel.kind === "waterChannel" &&
    channel.dimensions.width === 2 &&
    channel.params.depth === 0.5 &&
    channel.dimensions.length !== undefined,
);
check(
  "channel total length ≈ 25.0 m",
  channel !== null && Math.abs(worldPolylineLength(getWorldPoints(channel)) - 25.0) < 1.5,
  channel ? `${worldPolylineLength(getWorldPoints(channel))}` : "no channel",
);
const channelExtend = channel !== null && useEditorStore.getState().startExtendDrawing(channel.id);
useEditorStore.getState().addDrawingPoint(p(12, 46));
const channelExtended = useEditorStore.getState().finishDrawing();
check(
  "channel extends continuously",
  channelExtend === true && channelExtended?.id === channel?.id && (channelExtended?.params.points?.length ?? 0) === 4,
);

console.log("8. cancel + snapping helpers");
useEditorStore.getState().setTool("wall");
useEditorStore.getState().addDrawingPoint(p(0, 0));
useEditorStore.getState().cancelDrawing();
check("cancel clears drawing + target", useEditorStore.getState().drawingPoints.length === 0 && useEditorStore.getState().drawingTargetId === null);

const snapped = snapSegmentAngle(p(0, 0), p(10, 1));
check("angle snap to 0°", Math.abs(snapped.z) < 1e-9 && snapped.x > 10, `(${snapped.x.toFixed(2)}, ${snapped.z.toFixed(2)})`);
const snapped45 = snapSegmentAngle(p(0, 0), p(10, 9));
const radius45 = Math.hypot(10, 9);
check(
  "angle snap to 45° (segment length preserved)",
  Math.abs(snapped45.x - snapped45.z) < 1e-9 && Math.abs(Math.hypot(snapped45.x, snapped45.z) - radius45) < 1e-9,
  `(${snapped45.x.toFixed(2)}, ${snapped45.z.toFixed(2)})`,
);

const polylines = collectPolylineEndpoints(objects());
const firstEndpoint = polylines[0]?.worldPoints[0];
const nearSnap = firstEndpoint
  ? findNearestEndpoint(polylines, { x: firstEndpoint.x + 0.3, y: 0, z: firstEndpoint.z + 0.2 }, 0.8)
  : null;
check("endpoint snapping finds existing endpoints", nearSnap !== null);

const cursorResult = resolveCursorPoint({
  raw: firstEndpoint ? { x: firstEndpoint.x + 0.25, y: 0, z: firstEndpoint.z } : p(0, 0),
  previousPoint: null,
  snapToPoints: true,
  snapToAngle: true,
  snapToGrid: true,
  gridSize: 0.5,
  polylines,
});
check(
  "cursor resolution prefers endpoint snap",
  firstEndpoint !== undefined &&
    cursorResult.snappedToEndpoint !== null &&
    cursorResult.point.x === firstEndpoint.x &&
    cursorResult.point.z === firstEndpoint.z,
);

console.log("9. generators + undo/redo");
const boundary = generateBoundaryWall(project.plot);
check("boundary wall follows outline with gate", boundary.length === 1 && (boundary[0].params.points?.length ?? 0) === 5 && boundary[0].params.hasGate === true);
const garden = generateChaharBagh(project.plot);
check(
  "chahar bagh (channels + pond + trees)",
  garden.some((o) => o.kind === "waterChannel") && garden.some((o) => o.kind === "pond") && garden.filter((o) => o.kind === "tree").length >= 8,
);
const before = objects().length;
useEditorStore.getState().addObjects([...boundary, ...garden]);
const afterAdd = objects().length;
useEditorStore.getState().undo();
const afterUndo = objects().length;
useEditorStore.getState().redo();
check("undo/redo round-trip", afterUndo === before && objects().length === afterAdd, `${before} → ${afterUndo} → ${objects().length}`);

console.log("10. manipulation lock (camera conflict guard)");
check("manipulating is false initially", useEditorStore.getState().manipulating === false);
useEditorStore.getState().beginInteraction("drag:test");
check("beginInteraction locks camera rotation", useEditorStore.getState().manipulating === true);
useEditorStore.getState().endInteraction();
check("endInteraction restores camera controls", useEditorStore.getState().manipulating === false);

console.log("11. persistence: category-aware dimension limits");
const wallLong = assetObject("concrete-wall", p(0, -40));
wallLong.dimensions = { width: 0.3, length: 600, height: 2.4 }; // legitimate linear span
const projectWithLongWall: ProjectData = {
  ...project,
  meta: { ...project.meta, updatedAt: 1 },
  objects: [wallLong],
};
const longWallResult = parseProjectData(JSON.parse(JSON.stringify(projectWithLongWall)) as unknown);
check("wall longer than 500 m is accepted", longWallResult.success);

const badBuilding = assetObject("medium-villa", p(0, 0));
badBuilding.dimensions = { width: 6000, length: 10, height: 4 };
const projectWithBadBuilding = {
  ...project,
  meta: { ...project.meta, updatedAt: 1 },
  objects: [badBuilding],
};
const badResult = parseProjectData(JSON.parse(JSON.stringify(projectWithBadBuilding)) as unknown);
check(
  "oversized building width is rejected with structured issues",
  !badResult.success && badResult.issues.length > 0 && badResult.issues[0].message.includes("عرض"),
  badResult.success ? "unexpectedly accepted" : badResult.issues[0]?.message ?? "no issues",
);

const negativeDims = {
  ...project,
  meta: { ...project.meta, updatedAt: 1 },
  objects: [{ ...(JSON.parse(JSON.stringify(badBuilding)) as SceneObject), dimensions: { width: -5, length: 10, height: 4 } }],
};
const negativeResult = parseProjectData(JSON.parse(JSON.stringify(negativeDims)) as unknown);
check("negative dimensions are rejected", !negativeResult.success);

const nonFinite = {
  ...project,
  meta: { ...project.meta, updatedAt: 1 },
  objects: [
    {
      ...(JSON.parse(JSON.stringify(badBuilding)) as SceneObject),
      dimensions: { width: Number.NaN, length: 10, height: 4 },
    },
  ],
};
const nonFiniteResult = parseProjectData(JSON.parse(JSON.stringify(nonFinite)) as unknown);
check("non-finite dimensions are rejected", !nonFiniteResult.success);

console.log("12. legacy records are repaired, not discarded");
const legacy = JSON.parse(JSON.stringify(projectWithBadBuilding)) as Record<string, unknown>;
const legacyResult = parseProjectData(legacy, { repair: true });
check(
  "legacy out-of-range width loads with repairs",
  legacyResult.success && legacyResult.repairs.length > 0 && legacyResult.success === true,
);
if (legacyResult.success) {
  const repaired = legacyResult.data.objects[0];
  check("repaired width clamped to category max (500)", repaired.dimensions.width === 500, `${repaired.dimensions.width}`);
}

console.log("13. saveProject returns structured results (never throws)");
const store = useProjectStore.getState();
const invalidSave = await store.saveProject(projectWithBadBuilding as ProjectData);
check("invalid save is rejected with Persian issues", !invalidSave.success && invalidSave.issues.length > 0);
const fixedSave = await store.saveProject({
  ...(JSON.parse(JSON.stringify(projectWithLongWall)) as ProjectData),
  meta: { ...projectWithLongWall.meta, id: "smoke-long-wall" },
});
check("valid save succeeds after the failure (autosave recovers)", fixedSave.success);
const reloaded = await store.openProject("smoke-long-wall");
check(
  "saved project reloads with its long wall intact",
  reloaded.success && reloaded.project.objects[0].dimensions.length === 600,
);

console.log("14. import validation (valid + invalid JSON)");
const validImport = await store.importProject(new File([JSON.stringify(projectWithLongWall)], "ok.json"));
check("valid JSON import succeeds", validImport.success);
const invalidImport = await store.importProject(new File(['{"meta": {}}'], "bad.json"));
check(
  "invalid JSON import is rejected with Persian message",
  !invalidImport.success && invalidImport.message.length > 0,
  invalidImport.message,
);
const corruptImport = await store.importProject(new File(["{not json"], "corrupt.json"));
check("corrupt JSON never throws", !corruptImport.success && corruptImport.message.includes("JSON"));

console.log("15. land usage + snapshot round-trip");
const finalProject = useEditorStore.getState().project;
if (finalProject) {
  const usage = computeLandUsage(finalProject.plot, finalProject.objects);
  check("land usage computed", usage.occupiedArea > 0 && usage.remainingArea >= 0 && usage.objectCount === finalProject.objects.length);
  const roundTrip = parseProjectData(JSON.parse(JSON.stringify(finalProject)) as unknown);
  check("live project snapshot validates", roundTrip.success && roundTrip.data.schemaVersion === SCHEMA_VERSION);
  check("all objects preserved", roundTrip.success && roundTrip.data.objects.length === finalProject.objects.length);
  const polylinesOk = objects().filter((o) => isPolylineObject(o)).length >= 4;
  check("polyline objects survive round-trip", polylinesOk);
}

console.log("16. generators stay within limits even on max-size plots");
const bigProject = createProjectData({
  name: "زمین بزرگ",
  width: 500,
  length: 500,
  shape: "rectangle",
  points: [],
  groundMaterial: "grass",
  elevation: 0,
});
const bigSave: ProjectData = {
  ...bigProject,
  meta: { ...bigProject.meta, id: "smoke-big" },
  objects: [...generateBoundaryWall(bigProject.plot), ...generateChaharBagh(bigProject.plot)],
};
const bigResult = parseProjectData(JSON.parse(JSON.stringify(bigSave)) as unknown);
check(
  "500×500 m garden passes strict validation",
  bigResult.success,
  bigResult.success ? "" : bigResult.issues[0]?.message ?? "",
);

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECKS FAILED`);
process.exit(failures === 0 ? 0 : 1);
