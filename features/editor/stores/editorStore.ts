import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type {
  CameraMode,
  CameraState,
  ChannelDraft,
  ObjectParams,
  PlotConfig,
  ProjectData,
  SceneObject,
  SceneSettings,
  SceneSnapshot,
  ToolId,
  Vec3,
  WallDraft,
} from "@/types";
import { clampPositionToPlot } from "@/lib/utils/measurements";
import { createId } from "@/lib/utils/id";
import { getWorldPoints, toLocalPoints, worldPolylineLength, isPolylineObject } from "@/lib/utils/polylines";

const HISTORY_LIMIT = 60;
const COALESCE_MS = 1200;

export const DEFAULT_WALL_DRAFT: WallDraft = {
  height: 2.2,
  thickness: 0.25,
  material: "stucco",
  color: "#e8e2d6",
};

export const DEFAULT_CHANNEL_DRAFT: ChannelDraft = {
  width: 1.2,
  depth: 0.35,
  thickness: 0.25,
  material: "stone",
  color: "#8d8577",
};

function cloneSnapshot(objects: SceneObject[], plot: PlotConfig): SceneSnapshot {
  return {
    objects: JSON.parse(JSON.stringify(objects)) as SceneObject[],
    plot: JSON.parse(JSON.stringify(plot)) as PlotConfig,
  };
}

export interface ObjectPatch {
  name?: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  dimensions?: SceneObject["dimensions"];
  material?: SceneObject["material"];
  color?: string;
  visible?: boolean;
  locked?: boolean;
  groupId?: string | null;
  params?: ObjectParams;
}

interface MutationOptions {
  /** Skip pushing an undo snapshot (used for gizmo drags and sliders). */
  transient?: boolean;
  /** Consecutive mutations with the same key merge into one undo step. */
  coalesceKey?: string;
}

export interface EditorState {
  project: ProjectData | null;
  selectedIds: string[];
  hoveredId: string | null;
  activeTool: ToolId;
  cameraMode: CameraMode;
  previewMode: boolean;
  /** True while an object drag / gizmo manipulation is in progress. */
  manipulating: boolean;
  drawingPoints: Vec3[];
  drawingCursor: Vec3 | null;
  /** Existing polyline being extended (walls / water channels). */
  drawingTargetId: string | null;
  /** Number of leading drawing points that belong to the extended polyline. */
  drawingAnchorCount: number;
  draftWall: WallDraft;
  draftChannel: ChannelDraft;
  statusMessage: string | null;
  past: SceneSnapshot[];
  future: SceneSnapshot[];
  lastHistoryAt: number;
  lastHistoryKey: string | null;

  initProject: (project: ProjectData) => void;
  closeProject: () => void;
  getProject: () => ProjectData | null;

  setTool: (tool: ToolId) => void;
  setCameraMode: (mode: CameraMode) => void;
  setPreviewMode: (enabled: boolean) => void;
  setStatus: (message: string | null) => void;
  setManipulating: (value: boolean) => void;

  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  clearSelection: () => void;
  selectAll: () => void;
  setHovered: (id: string | null) => void;

  addObject: (object: SceneObject, options?: MutationOptions) => void;
  addObjects: (objects: SceneObject[], options?: MutationOptions) => void;
  updateObject: (id: string, patch: ObjectPatch, options?: MutationOptions) => void;
  updateObjects: (updates: Array<{ id: string; patch: ObjectPatch }>, options?: MutationOptions) => void;
  removeObjects: (ids: string[]) => void;
  duplicateObjects: (ids: string[]) => string[];
  groupObjects: (ids: string[]) => void;
  ungroupObjects: (ids: string[]) => void;

  setPlot: (patch: Partial<PlotConfig>, options?: MutationOptions) => void;
  setSettings: (patch: Partial<SceneSettings>) => void;
  setCameraState: (camera: CameraState) => void;
  renameProject: (name: string) => void;

  addDrawingPoint: (point: Vec3) => void;
  setDrawingCursor: (point: Vec3 | null) => void;
  removeLastDrawingPoint: () => void;
  cancelDrawing: () => void;
  finishDrawing: () => SceneObject | null;
  /** Closes the polyline back to its first point, then finishes. */
  closeDrawing: () => SceneObject | null;
  /** Continues drawing an existing wall / channel from its last endpoint. */
  startExtendDrawing: (objectId: string) => boolean;
  setDraftWall: (patch: Partial<WallDraft>) => void;
  setDraftChannel: (patch: Partial<ChannelDraft>) => void;

  /** Starts a continuous interaction (drag / gizmo / slider): one undo step. */
  beginInteraction: (coalesceKey?: string) => void;
  endInteraction: () => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

function findGroupIds(objects: SceneObject[], ids: string[]): string[] {
  const groups = new Set<string>();
  for (const object of objects) {
    if (ids.includes(object.id) && object.groupId) groups.add(object.groupId);
  }
  if (groups.size === 0) return ids;
  const expanded = new Set(ids);
  for (const object of objects) {
    if (object.groupId && groups.has(object.groupId)) expanded.add(object.id);
  }
  return [...expanded];
}

export const useEditorStore = create<EditorState>()(
  subscribeWithSelector((set, get) => {
    /** Pushes a snapshot of the current scene onto the undo stack. */
    const pushHistory = (options?: MutationOptions): void => {
      if (options?.transient) return;
      const state = get();
      if (!state.project) return;
      const now = Date.now();
      const key = options?.coalesceKey ?? null;
      const canCoalesce = key !== null && key === state.lastHistoryKey && now - state.lastHistoryAt < COALESCE_MS;
      const past = canCoalesce ? state.past : [...state.past, cloneSnapshot(state.project.objects, state.project.plot)];
      set({
        past: past.slice(-HISTORY_LIMIT),
        future: [],
        lastHistoryAt: now,
        lastHistoryKey: key,
      });
    };

    const applyToObjects = (updates: Array<{ id: string; patch: ObjectPatch }>, project: ProjectData): ProjectData => {
      const updateMap = new Map(updates.map((u) => [u.id, u.patch]));
      return {
        ...project,
        objects: project.objects.map((object) => {
          const patch = updateMap.get(object.id);
          if (!patch) return object;
          let position = patch.position ?? object.position;
          if (patch.position && get().project && get().project?.settings.constrainToPlot) {
            position = clampPositionToPlot(position, project.plot);
          }
          return {
            ...object,
            ...patch,
            position,
            params: patch.params ? { ...object.params, ...patch.params } : object.params,
          };
        }),
      };
    };

    return {
      project: null,
      selectedIds: [],
      hoveredId: null,
      activeTool: "select",
      cameraMode: "orbit",
      previewMode: false,
      manipulating: false,
      drawingPoints: [],
      drawingCursor: null,
      drawingTargetId: null,
      drawingAnchorCount: 0,
      draftWall: { ...DEFAULT_WALL_DRAFT },
      draftChannel: { ...DEFAULT_CHANNEL_DRAFT },
      statusMessage: null,
      past: [],
      future: [],
      lastHistoryAt: 0,
      lastHistoryKey: null,

      initProject: (project) =>
        set({
          project,
          selectedIds: [],
          hoveredId: null,
          activeTool: "select",
          manipulating: false,
          drawingPoints: [],
          drawingCursor: null,
          drawingTargetId: null,
          drawingAnchorCount: 0,
          draftWall: { ...DEFAULT_WALL_DRAFT },
          draftChannel: { ...DEFAULT_CHANNEL_DRAFT },
          past: [],
          future: [],
          lastHistoryAt: 0,
          lastHistoryKey: null,
          statusMessage: null,
        }),

      closeProject: () =>
        set({
          project: null,
          selectedIds: [],
          drawingPoints: [],
          drawingCursor: null,
          drawingTargetId: null,
          drawingAnchorCount: 0,
          manipulating: false,
          past: [],
          future: [],
        }),

      getProject: () => get().project,

      setTool: (tool) =>
        set((state) => {
          const keepsDrawing = tool === "wall" || tool === "channel";
          const sameDrawingFamily =
            keepsDrawing &&
            ((tool === "wall" && state.activeTool === "wall") || (tool === "channel" && state.activeTool === "channel"));
          return {
            activeTool: tool,
            drawingPoints: sameDrawingFamily ? state.drawingPoints : [],
            drawingCursor: sameDrawingFamily ? state.drawingCursor : null,
            drawingTargetId: sameDrawingFamily ? state.drawingTargetId : null,
            drawingAnchorCount: sameDrawingFamily ? state.drawingAnchorCount : 0,
          };
        }),

      setCameraMode: (mode) => set({ cameraMode: mode }),
      setPreviewMode: (enabled) => set({ previewMode: enabled }),
      setStatus: (message) => set({ statusMessage: message }),
      setManipulating: (value) => set({ manipulating: value }),

      select: (ids) => set({ selectedIds: ids }),
      toggleSelect: (id) =>
        set((state) => ({
          selectedIds: state.selectedIds.includes(id)
            ? state.selectedIds.filter((existing) => existing !== id)
            : [...state.selectedIds, id],
        })),
      clearSelection: () => set({ selectedIds: [] }),
      selectAll: () => set((state) => ({ selectedIds: state.project?.objects.map((o) => o.id) ?? [] })),
      setHovered: (id) => set({ hoveredId: id }),

      addObject: (object, options) => {
        pushHistory(options);
        set((state) => {
          if (!state.project) return state;
          return {
            project: { ...state.project, objects: [...state.project.objects, object] },
            selectedIds: [object.id],
            statusMessage: `«${object.name}» به صحنه اضافه شد`,
          };
        });
      },

      addObjects: (objects, options) => {
        pushHistory(options);
        set((state) => {
          if (!state.project) return state;
          return {
            project: { ...state.project, objects: [...state.project.objects, ...objects] },
            selectedIds: objects.map((o) => o.id),
          };
        });
      },

      updateObject: (id, patch, options) => get().updateObjects([{ id, patch }], options),

      updateObjects: (updates, options) => {
        pushHistory(options);
        set((state) => {
          if (!state.project) return state;
          return { project: applyToObjects(updates, state.project) };
        });
      },

      removeObjects: (ids) => {
        const state = get();
        if (!state.project) return;
        const targets = findGroupIds(state.project.objects, ids).filter((id) => {
          const object = state.project?.objects.find((o) => o.id === id);
          return object && !object.locked;
        });
        if (targets.length === 0) {
          set({ statusMessage: "اشیاء انتخاب‌شده قفل هستند" });
          return;
        }
        pushHistory();
        set((current) => {
          if (!current.project) return current;
          return {
            project: {
              ...current.project,
              objects: current.project.objects.filter((o) => !targets.includes(o.id)),
            },
            selectedIds: [],
            statusMessage: `${targets.length} شیء حذف شد`,
          };
        });
      },

      duplicateObjects: (ids) => {
        const state = get();
        if (!state.project || ids.length === 0) return [];
        pushHistory();
        const clones: SceneObject[] = [];
        for (const id of findGroupIds(state.project.objects, ids)) {
          const source = state.project.objects.find((o) => o.id === id);
          if (!source) continue;
          clones.push({
            ...(JSON.parse(JSON.stringify(source)) as SceneObject),
            id: createId(source.kind),
            name: `${source.name} (کپی)`,
            position: { ...source.position, x: source.position.x + 1, z: source.position.z + 1 },
          });
        }
        set((current) => {
          if (!current.project) return current;
          return {
            project: { ...current.project, objects: [...current.project.objects, ...clones] },
            selectedIds: clones.map((o) => o.id),
            statusMessage: `${clones.length} شیء کپی شد`,
          };
        });
        return clones.map((o) => o.id);
      },

      groupObjects: (ids) => {
        if (ids.length < 2) return;
        const groupId = createId("group");
        pushHistory({ coalesceKey: `group:${groupId}` });
        set((current) => {
          if (!current.project) return current;
          return {
            project: applyToObjects(
              ids.map((id) => ({ id, patch: { groupId } })),
              current.project,
            ),
          };
        });
      },

      ungroupObjects: (ids) => {
        const state = get();
        if (!state.project) return;
        const targets = findGroupIds(state.project.objects, ids);
        pushHistory({ coalesceKey: "ungroup" });
        set((current) => {
          if (!current.project) return current;
          return {
            project: applyToObjects(
              targets.map((id) => ({ id, patch: { groupId: null } })),
              current.project,
            ),
          };
        });
      },

      setPlot: (patch, options) => {
        pushHistory(options);
        set((state) => {
          if (!state.project) return state;
          return { project: { ...state.project, plot: { ...state.project.plot, ...patch } } };
        });
      },

      setSettings: (patch) =>
        set((state) => {
          if (!state.project) return state;
          return { project: { ...state.project, settings: { ...state.project.settings, ...patch } } };
        }),

      setCameraState: (camera) =>
        set((state) => {
          if (!state.project) return state;
          return { project: { ...state.project, camera } };
        }),

      renameProject: (name) =>
        set((state) => {
          if (!state.project) return state;
          return {
            project: { ...state.project, meta: { ...state.project.meta, name } },
          };
        }),

      addDrawingPoint: (point) =>
        set((state) => ({ drawingPoints: [...state.drawingPoints, point], drawingCursor: point })),

      setDrawingCursor: (point) => set({ drawingCursor: point }),

      removeLastDrawingPoint: () => {
        const state = get();
        const points = state.drawingPoints;
        const minimum = state.drawingTargetId ? state.drawingAnchorCount : 1;
        if (points.length <= minimum) {
          if (state.drawingTargetId) {
            set({ statusMessage: "بخش‌های اولیه قابل حذف نیستند؛ برای انصراف Esc را بزنید" });
          }
          return;
        }
        set({
          drawingPoints: points.slice(0, -1),
          drawingCursor: points[points.length - 2] ?? null,
        });
      },

      cancelDrawing: () =>
        set({
          drawingPoints: [],
          drawingCursor: null,
          drawingTargetId: null,
          drawingAnchorCount: 0,
          statusMessage: "ترسیم لغو شد",
        }),

      setDraftWall: (patch) => set((state) => ({ draftWall: { ...state.draftWall, ...patch } })),
      setDraftChannel: (patch) => set((state) => ({ draftChannel: { ...state.draftChannel, ...patch } })),

      startExtendDrawing: (objectId) => {
        const state = get();
        const project = state.project;
        const object = project?.objects.find((o) => o.id === objectId);
        if (!project || !object || !isPolylineObject(object)) return false;

        const worldPoints = getWorldPoints(object);
        const isChannel = object.kind === "waterChannel";
        set({
          activeTool: isChannel ? "channel" : "wall",
          drawingPoints: worldPoints,
          drawingCursor: worldPoints[worldPoints.length - 1],
          drawingTargetId: object.id,
          drawingAnchorCount: worldPoints.length,
          draftWall: isChannel
            ? state.draftWall
            : {
                height: object.dimensions.height,
                thickness: object.params.thickness ?? object.dimensions.width,
                material: object.material,
                color: object.color,
              },
          draftChannel: isChannel
            ? {
                width: object.dimensions.width,
                depth: object.params.depth ?? 0.35,
                thickness: object.params.thickness ?? 0.25,
                material: object.material,
                color: object.color,
              }
            : state.draftChannel,
          statusMessage: "ادامه ترسیم از آخرین نقطه فعال شد",
        });
        return true;
      },

      closeDrawing: () => {
        const state = get();
        const points = state.drawingPoints;
        if (points.length < 3) {
          set({ statusMessage: "برای بستن چندضلعی حداقل ۳ نقطه لازم است" });
          return null;
        }
        set({ drawingPoints: [...points, { ...points[0] }] });
        return get().finishDrawing();
      },

      finishDrawing: () => {
        const state = get();
        const project = state.project;
        if (!project) return null;
        const points = state.drawingPoints;
        if (points.length < 2) return null;
        const isChannel = state.activeTool === "channel";
        const totalLength = worldPolylineLength(points);

        /* -------- extend an existing wall / water channel -------- */
        if (state.drawingTargetId) {
          const target = project.objects.find((o) => o.id === state.drawingTargetId);
          if (target) {
            const localPoints = toLocalPoints(target, points);
            const merged: SceneObject = {
              ...target,
              material: isChannel ? state.draftChannel.material : state.draftWall.material,
              color: isChannel ? state.draftChannel.color : state.draftWall.color,
              dimensions: isChannel
                ? {
                    width: state.draftChannel.width,
                    length: Math.max(0.5, totalLength),
                    height: Math.max(0.2, state.draftChannel.depth + 0.1),
                  }
                : {
                    width: state.draftWall.thickness,
                    length: Math.max(0.5, totalLength),
                    height: state.draftWall.height,
                  },
              params: isChannel
                ? {
                    ...target.params,
                    points: localPoints,
                    width: state.draftChannel.width,
                    depth: state.draftChannel.depth,
                    thickness: state.draftChannel.thickness,
                  }
                : {
                    ...target.params,
                    points: localPoints,
                    thickness: state.draftWall.thickness,
                  },
            };
            pushHistory();
            set((current) => {
              if (!current.project) return current;
              return {
                project: {
                  ...current.project,
                  objects: current.project.objects.map((o) => (o.id === target.id ? merged : o)),
                },
                drawingPoints: [],
                drawingCursor: null,
                drawingTargetId: null,
                drawingAnchorCount: 0,
                selectedIds: [target.id],
                statusMessage: `«${target.name}» تا طول ${totalLength.toFixed(1)} متر امتداد یافت`,
              };
            });
            return merged;
          }
        }

        /* -------- create a new wall / water channel -------- */
        const first = points[0];
        const localPoints = points.map((p) => ({ x: p.x - first.x, y: 0, z: p.z - first.z }));
        const object: SceneObject = isChannel
          ? {
              id: createId("channel"),
              assetId: "custom-water-channel",
              kind: "waterChannel",
              name: "آبراه سفارشی",
              position: { x: first.x, y: project.plot.elevation, z: first.z },
              rotation: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 },
              dimensions: {
                width: state.draftChannel.width,
                length: Math.max(0.5, totalLength),
                height: Math.max(0.2, state.draftChannel.depth + 0.1),
              },
              material: state.draftChannel.material,
              color: state.draftChannel.color,
              visible: true,
              locked: false,
              groupId: null,
              params: {
                points: localPoints,
                width: state.draftChannel.width,
                depth: state.draftChannel.depth,
                thickness: state.draftChannel.thickness,
                flowSpeed: 1,
                reflective: true,
              },
            }
          : {
              id: createId("wall"),
              assetId: "custom-wall",
              kind: "wall",
              name: "دیوار سفارشی",
              position: { x: first.x, y: project.plot.elevation, z: first.z },
              rotation: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 },
              dimensions: {
                width: state.draftWall.thickness,
                length: Math.max(0.5, totalLength),
                height: state.draftWall.height,
              },
              material: state.draftWall.material,
              color: state.draftWall.color,
              visible: true,
              locked: false,
              groupId: null,
              params: { points: localPoints, thickness: state.draftWall.thickness, hasGate: false, gateWidth: 3 },
            };

        pushHistory();
        set((current) => {
          if (!current.project) return current;
          return {
            project: { ...current.project, objects: [...current.project.objects, object] },
            drawingPoints: [],
            drawingCursor: null,
            drawingTargetId: null,
            drawingAnchorCount: 0,
            selectedIds: [object.id],
            statusMessage: `«${object.name}» با طول ${totalLength.toFixed(1)} متر ساخته شد`,
          };
        });
        return object;
      },

      beginInteraction: (coalesceKey) => {
        pushHistory({ coalesceKey: coalesceKey ?? `interaction:${Date.now()}` });
        set({ manipulating: true });
      },

      endInteraction: () => set({ lastHistoryKey: null, manipulating: false }),

      undo: () => {
        const state = get();
        if (!state.project || state.past.length === 0) return;
        const previous = state.past[state.past.length - 1];
        const current = cloneSnapshot(state.project.objects, state.project.plot);
        set({
          project: { ...state.project, objects: previous.objects, plot: previous.plot },
          past: state.past.slice(0, -1),
          future: [...state.future, current].slice(-HISTORY_LIMIT),
          selectedIds: [],
          lastHistoryKey: null,
          statusMessage: "بازگردانی انجام شد",
        });
      },

      redo: () => {
        const state = get();
        if (!state.project || state.future.length === 0) return;
        const next = state.future[state.future.length - 1];
        const current = cloneSnapshot(state.project.objects, state.project.plot);
        set({
          project: { ...state.project, objects: next.objects, plot: next.plot },
          past: [...state.past, current].slice(-HISTORY_LIMIT),
          future: state.future.slice(0, -1),
          selectedIds: [],
          lastHistoryKey: null,
          statusMessage: "انجام دوباره انجام شد",
        });
      },

      canUndo: () => get().past.length > 0,
      canRedo: () => get().future.length > 0,
    };
  }),
);
