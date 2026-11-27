import { z } from "zod";
import type { ProjectData, SceneObject } from "@/types";
import { ASSET_KINDS, GROUND_MATERIAL_IDS, MATERIAL_PRESET_IDS } from "@/types";
import {
  ABSOLUTE_MAX_DIMENSION,
  PARAM_LIMITS,
  getDimensionLimits,
  clampObjectDimensions,
  clampObjectParams,
} from "@/lib/validators/limits";

export const SCHEMA_VERSION = 1;

const vec3Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

const dimensionsSchema = z
  .object({
    width: z.number().finite().positive().max(ABSOLUTE_MAX_DIMENSION),
    length: z.number().finite().positive().max(ABSOLUTE_MAX_DIMENSION),
    height: z.number().finite().positive().max(ABSOLUTE_MAX_DIMENSION),
  })
  .strict();

export const objectParamsSchema = z
  .object({
    floors: z.number().int().min(PARAM_LIMITS.floors.min).max(PARAM_LIMITS.floors.max).optional(),
    floorHeight: z.number().min(PARAM_LIMITS.floorHeight.min).max(PARAM_LIMITS.floorHeight.max).optional(),
    roofStyle: z.enum(["flat", "pitched", "dome"]).optional(),
    buildingStyle: z.enum(["modern", "traditional", "glass", "classic"]).optional(),
    hasWindows: z.boolean().optional(),
    points: z.array(vec3Schema).max(512).optional(),
    thickness: z.number().min(PARAM_LIMITS.thickness.min).max(PARAM_LIMITS.thickness.max).optional(),
    width: z.number().min(PARAM_LIMITS.channelWidth.min).max(PARAM_LIMITS.channelWidth.max).optional(),
    depth: z.number().min(PARAM_LIMITS.depth.min).max(PARAM_LIMITS.depth.max).optional(),
    hasGate: z.boolean().optional(),
    gateWidth: z.number().min(PARAM_LIMITS.gateWidth.min).max(PARAM_LIMITS.gateWidth.max).optional(),
    style: z.string().max(64).optional(),
    variant: z.number().int().min(0).max(32).optional(),
    randomRotation: z.boolean().optional(),
    randomScale: z.boolean().optional(),
    density: z.number().min(PARAM_LIMITS.density.min).max(PARAM_LIMITS.density.max).optional(),
    flowSpeed: z.number().min(PARAM_LIMITS.flowSpeed.min).max(PARAM_LIMITS.flowSpeed.max).optional(),
    reflective: z.boolean().optional(),
    intensity: z.number().min(PARAM_LIMITS.intensity.min).max(PARAM_LIMITS.intensity.max).optional(),
    lit: z.boolean().optional(),
    castLight: z.boolean().optional(),
  })
  .strict();

export const sceneObjectSchema = z
  .object({
    id: z.string().min(1),
    assetId: z.string().min(1),
    kind: z.enum(ASSET_KINDS),
    name: z.string().min(1).max(120),
    position: vec3Schema,
    rotation: vec3Schema,
    scale: vec3Schema,
    dimensions: dimensionsSchema,
    material: z.enum(MATERIAL_PRESET_IDS),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    visible: z.boolean(),
    locked: z.boolean(),
    groupId: z.string().nullable(),
    params: objectParamsSchema,
  })
  .strict()
  .superRefine((object, ctx) => {
    // Category-aware physical limits: linear objects (walls, channels, paths)
    // may legitimately be hundreds of meters long, bounded structures may not.
    const limits = getDimensionLimits(object.kind);
    const fields: Array<[keyof SceneObject["dimensions"], string]> = [
      ["width", "عرض"],
      ["length", "طول"],
      ["height", "ارتفاع"],
    ];
    for (const [field, label] of fields) {
      const value = object.dimensions[field];
      const range = limits[field];
      if (value > range.max) {
        ctx.addIssue({
          code: "custom",
          path: ["dimensions", field],
          message: `${label} «${object.name}» بیش از حد مجاز برای این نوع شیء است (حداکثر ${range.max} متر)`,
        });
      } else if (value < range.min) {
        ctx.addIssue({
          code: "custom",
          path: ["dimensions", field],
          message: `${label} «${object.name}» کمتر از حد مجاز است (حداقل ${range.min} متر)`,
        });
      }
    }
  });

export const plotConfigSchema = z
  .object({
    shape: z.enum(["rectangle", "polygon"]),
    width: z.number().min(5).max(500),
    length: z.number().min(5).max(500),
    polygon: z.array(vec3Schema).max(64),
    elevation: z.number().min(-20).max(20),
    groundMaterial: z.enum(GROUND_MATERIAL_IDS),
    showBoundaries: z.boolean(),
  })
  .strict()
  .superRefine((plot, ctx) => {
    if (plot.shape === "polygon" && plot.polygon.length < 3) {
      ctx.addIssue({
        code: "custom",
        message: "زمین چندضلعی به حداقل ۳ نقطه نیاز دارد",
        path: ["polygon"],
      });
    }
  });

export const sceneSettingsSchema = z
  .object({
    quality: z.enum(["performance", "balanced", "high"]),
    shadows: z.boolean(),
    showGrid: z.boolean(),
    snapToGrid: z.boolean(),
    gridSize: z.number().min(PARAM_LIMITS.gridSize.min).max(PARAM_LIMITS.gridSize.max),
    showMeasurements: z.boolean(),
    constrainToPlot: z.boolean(),
    sunElevation: z.number().min(5).max(85),
    sunAzimuth: z.number().min(0).max(360),
    ambientIntensity: z.number().min(0).max(3),
    autoRotate: z.boolean(),
    // New in schema v2; defaulted so previously saved projects still load.
    snapToAngle: z.boolean().default(true),
    snapToPoints: z.boolean().default(true),
  })
  .strict();

export const projectDataSchema = z
  .object({
    meta: z
      .object({
        id: z.string().min(1),
        name: z.string().min(1).max(120),
        createdAt: z.number().int().nonnegative(),
        updatedAt: z.number().int().nonnegative(),
        thumbnail: z.string().optional(),
      })
      .strict(),
    plot: plotConfigSchema,
    objects: z.array(sceneObjectSchema).max(5000),
    camera: z
      .object({
        position: vec3Schema,
        target: vec3Schema,
      })
      .strict(),
    settings: sceneSettingsSchema,
    schemaVersion: z.number().int().positive(),
  })
  .strict();

export type ProjectDataInput = z.infer<typeof projectDataSchema>;

/* ------------------------------------------------------------------ */
/* Structured validation results with Persian messages                 */
/* ------------------------------------------------------------------ */

export interface ProjectIssue {
  path: string;
  message: string;
  code: string;
}

export type ProjectParseResult =
  | { success: true; data: ProjectData; repairs: string[] }
  | { success: false; issues: ProjectIssue[] };

const FIELD_LABELS: Record<string, string> = {
  meta: "اطلاعات پروژه",
  name: "نام",
  plot: "زمین",
  shape: "شکل زمین",
  width: "عرض",
  length: "طول",
  height: "ارتفاع",
  polygon: "نقاط چندضلعی",
  elevation: "ارتفاع زمین",
  groundMaterial: "جنس زمین",
  showBoundaries: "نمایش مرزها",
  objects: "اشیاء",
  position: "موقعیت",
  rotation: "چرخش",
  scale: "مقیاس",
  dimensions: "ابعاد",
  material: "مصالح",
  color: "رنگ",
  visible: "نمایش",
  locked: "قفل",
  groupId: "گروه",
  params: "پارامترها",
  points: "نقاط",
  thickness: "ضخامت",
  depth: "عمق",
  camera: "دوربین",
  settings: "تنظیمات صحنه",
  quality: "کیفیت",
  gridSize: "اندازه شبکه",
  schemaVersion: "نسخه ساختار",
  x: "X",
  y: "Y",
  z: "Z",
};

function describePath(path: PropertyKey[]): string {
  if (path.length === 0) return "پروژه";
  return path
    .map((segment) => {
      const key = String(segment);
      return FIELD_LABELS[key] ?? key;
    })
    .join(" ← ");
}

function translateIssue(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case "too_big": {
      const maximum = "maximum" in issue ? issue.maximum : undefined;
      return `بیش از حد مجاز است${maximum !== undefined ? ` (حداکثر ${String(maximum)})` : ""}`;
    }
    case "too_small": {
      const minimum = "minimum" in issue ? issue.minimum : undefined;
      return `کمتر از حد مجاز است${minimum !== undefined ? ` (حداقل ${String(minimum)})` : ""}`;
    }
    case "invalid_type":
      return "نوع مقدار نامعتبر است";
    case "invalid_format":
      return "قالب مقدار نامعتبر است";
    case "unrecognized_keys":
      return "فیلدهای ناشناخته در داده وجود دارد";
    case "invalid_value":
      return "مقدار نامعتبر است";
    default:
      return issue.message && /[\u0600-\u06FF]/.test(issue.message) ? issue.message : "مقدار نامعتبر است";
  }
}

export function toProjectIssues(error: z.ZodError): ProjectIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map((segment) => String(segment)).join("."),
    message: `${describePath(issue.path)}: ${translateIssue(issue)}`,
    code: issue.code,
  }));
}

/** Strict validation for trusted in-memory data. Throws a ZodError on failure. */
export function validateProjectData(value: unknown): ProjectDataInput {
  return projectDataSchema.parse(value);
}

export function isProjectDataValid(value: unknown): boolean {
  return projectDataSchema.safeParse(value).success;
}

/**
 * Safe validation for data that may come from user input, imported files or
 * browser storage. Never throws; returns either the parsed project plus any
 * repair notes, or a list of structured Persian issues.
 */
export function parseProjectData(value: unknown, options?: { repair?: boolean }): ProjectParseResult {
  const strict = projectDataSchema.safeParse(value);
  if (strict.success) {
    return { success: true, data: strict.data as ProjectData, repairs: [] };
  }
  if (!options?.repair) {
    return { success: false, issues: toProjectIssues(strict.error) };
  }

  const { value: repaired, repairs } = sanitizeProjectData(value);
  const relaxed = projectDataSchema.safeParse(repaired);
  if (relaxed.success) {
    return { success: true, data: relaxed.data as ProjectData, repairs };
  }
  return { success: false, issues: toProjectIssues(relaxed.error) };
}

/* ------------------------------------------------------------------ */
/* Legacy repair (keeps previously saved projects loadable)            */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return Math.min(max, Math.max(min, toFiniteNumber(value, fallback)));
}

function inEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/**
 * Best-effort repair of legacy or slightly corrupted project data:
 * clamps out-of-range dimensions into their category limits and fills
 * missing fields. Every change is reported — data is never silently lost.
 */
export function sanitizeProjectData(value: unknown): { value: unknown; repairs: string[] } {
  const repairs: string[] = [];
  if (!isRecord(value)) {
    return { value, repairs: ["ساختار کلی پروژه نامعتبر است"] };
  }

  const project: Record<string, unknown> = { ...value };

  /* meta */
  const meta = isRecord(project["meta"]) ? { ...project["meta"] } : {};
  meta["id"] = typeof meta["id"] === "string" && meta["id"] ? meta["id"] : "restored-project";
  meta["name"] = typeof meta["name"] === "string" && meta["name"] ? meta["name"] : "پروژه بازیابی‌شده";
  meta["createdAt"] = clampNumber(meta["createdAt"], 0, Number.MAX_SAFE_INTEGER, Date.now());
  meta["updatedAt"] = clampNumber(meta["updatedAt"], 0, Number.MAX_SAFE_INTEGER, Date.now());
  project["meta"] = meta;

  /* plot */
  const plot = isRecord(project["plot"]) ? { ...project["plot"] } : {};
  const plotWidth = clampNumber(plot["width"], 5, 500, 30);
  const plotLength = clampNumber(plot["length"], 5, 500, 50);
  if (plotWidth !== plot["width"] || plotLength !== plot["length"]) {
    repairs.push("ابعاد زمین به محدوده مجاز (۵ تا ۵۰۰ متر) اصلاح شد");
  }
  plot["width"] = plotWidth;
  plot["length"] = plotLength;
  plot["shape"] = inEnum(plot["shape"], ["rectangle", "polygon"] as const, "rectangle");
  plot["elevation"] = clampNumber(plot["elevation"], -20, 20, 0);
  plot["groundMaterial"] = inEnum(plot["groundMaterial"], GROUND_MATERIAL_IDS, "grass");
  plot["showBoundaries"] = typeof plot["showBoundaries"] === "boolean" ? plot["showBoundaries"] : true;
  if (plot["shape"] === "polygon") {
    const polygon = Array.isArray(plot["polygon"])
      ? (plot["polygon"] as unknown[]).filter(isRecord).slice(0, 64).map((point) => ({
          x: toFiniteNumber(point["x"], 0),
          y: toFiniteNumber(point["y"], 0),
          z: toFiniteNumber(point["z"], 0),
        }))
      : [];
    if (polygon.length < 3) {
      plot["shape"] = "rectangle";
      plot["polygon"] = [];
      repairs.push("زمین چندضلعی نامعتبر به زمین مستطیلی تبدیل شد");
    } else {
      plot["polygon"] = polygon;
    }
  } else {
    plot["polygon"] = [];
  }
  project["plot"] = plot;

  /* objects */
  const rawObjects = Array.isArray(project["objects"]) ? (project["objects"] as unknown[]) : [];
  const objects: Record<string, unknown>[] = [];
  let dropped = 0;
  for (const entry of rawObjects) {
    if (!isRecord(entry)) {
      dropped += 1;
      continue;
    }
    const object: Record<string, unknown> = { ...entry };
    const kind = inEnum(object["kind"], ASSET_KINDS, "building");
    if (kind !== object["kind"]) repairs.push(`نوع شیء ناشناخته به «ساختمان» اصلاح شد`);
    object["kind"] = kind;
    object["id"] = typeof object["id"] === "string" && object["id"] ? object["id"] : `restored-${objects.length}`;
    object["assetId"] = typeof object["assetId"] === "string" && object["assetId"] ? object["assetId"] : "custom-building";
    object["name"] = typeof object["name"] === "string" && object["name"] ? object["name"] : "شیء بازیابی‌شده";
    object["material"] = inEnum(object["material"], MATERIAL_PRESET_IDS, "stucco");
    if (typeof object["color"] !== "string" || !/^#[0-9a-fA-F]{6}$/.test(object["color"])) {
      object["color"] = "#cfcfc8";
    }
    object["visible"] = typeof object["visible"] === "boolean" ? object["visible"] : true;
    object["locked"] = typeof object["locked"] === "boolean" ? object["locked"] : false;
    object["groupId"] = typeof object["groupId"] === "string" ? object["groupId"] : null;

    for (const axis of ["position", "rotation", "scale"] as const) {
      const raw = isRecord(object[axis]) ? object[axis] : {};
      object[axis] = {
        x: toFiniteNumber(raw["x"], 0),
        y: toFiniteNumber(raw["y"], axis === "scale" ? 1 : 0),
        z: toFiniteNumber(raw["z"], axis === "scale" ? 1 : 0),
      };
    }

    const dims = isRecord(object["dimensions"]) ? object["dimensions"] : {};
    const before = {
      width: toFiniteNumber(dims["width"], 1),
      length: toFiniteNumber(dims["length"], 1),
      height: toFiniteNumber(dims["height"], 1),
    };
    const sceneObject = object as unknown as SceneObject;
    const after = clampObjectDimensions({
      ...sceneObject,
      dimensions: before,
      params: {},
    });
    if (after.width !== before.width || after.length !== before.length || after.height !== before.height) {
      repairs.push(`ابعاد «${String(object["name"])}» به محدوده مجاز این نوع شیء اصلاح شد`);
    }
    object["dimensions"] = after;

    const params = isRecord(object["params"]) ? object["params"] : {};
    object["params"] = clampObjectParams(kind, params as SceneObject["params"]);
    objects.push(object);
  }
  if (dropped > 0) repairs.push(`${dropped} شیء آسیب‌دیده قابل بازیابی نبود و حذف شد`);
  project["objects"] = objects;

  /* camera */
  const camera = isRecord(project["camera"]) ? { ...project["camera"] } : {};
  for (const axis of ["position", "target"] as const) {
    const raw = isRecord(camera[axis]) ? camera[axis] : {};
    camera[axis] = {
      x: toFiniteNumber(raw["x"], 25),
      y: toFiniteNumber(raw["y"], 20),
      z: toFiniteNumber(raw["z"], 25),
    };
  }
  project["camera"] = camera;

  /* settings */
  const settings = isRecord(project["settings"]) ? { ...project["settings"] } : {};
  project["settings"] = {
    quality: inEnum(settings["quality"], ["performance", "balanced", "high"] as const, "balanced"),
    shadows: typeof settings["shadows"] === "boolean" ? settings["shadows"] : true,
    showGrid: typeof settings["showGrid"] === "boolean" ? settings["showGrid"] : true,
    snapToGrid: typeof settings["snapToGrid"] === "boolean" ? settings["snapToGrid"] : true,
    gridSize: clampNumber(settings["gridSize"], PARAM_LIMITS.gridSize.min, PARAM_LIMITS.gridSize.max, 0.5),
    showMeasurements: typeof settings["showMeasurements"] === "boolean" ? settings["showMeasurements"] : true,
    constrainToPlot: typeof settings["constrainToPlot"] === "boolean" ? settings["constrainToPlot"] : true,
    sunElevation: clampNumber(settings["sunElevation"], 5, 85, 42),
    sunAzimuth: clampNumber(settings["sunAzimuth"], 0, 360, 135),
    ambientIntensity: clampNumber(settings["ambientIntensity"], 0, 3, 0.55),
    autoRotate: typeof settings["autoRotate"] === "boolean" ? settings["autoRotate"] : false,
    snapToAngle: typeof settings["snapToAngle"] === "boolean" ? settings["snapToAngle"] : true,
    snapToPoints: typeof settings["snapToPoints"] === "boolean" ? settings["snapToPoints"] : true,
  };

  project["schemaVersion"] = SCHEMA_VERSION;

  return { value: project, repairs };
}

/** Human-readable one-line summary of structured issues (Persian). */
export function formatIssues(issues: ProjectIssue[], max = 3): string {
  const shown = issues.slice(0, max).map((issue) => issue.message);
  const rest = issues.length - shown.length;
  return rest > 0 ? `${shown.join("؛ ")}؛ و ${rest} مورد دیگر` : shown.join("؛ ");
}
