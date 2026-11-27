import { create } from "zustand";
import type { ProjectData, ProjectMeta } from "@/types";
import { projectDb } from "@/lib/storage/projectDb";
import { createId } from "@/lib/utils/id";
import { parseProjectData, formatIssues, SCHEMA_VERSION } from "@/lib/validators/project";
import { downloadJson } from "@/lib/three/screenshot";
import type { LoadResult, SaveResult, StorageIssue } from "@/features/projects/types";

function toMeta(project: ProjectData): ProjectMeta {
  return { ...project.meta };
}

export interface ImportResult {
  success: boolean;
  project?: ProjectData;
  message: string;
  repairs: string[];
}

export interface ProjectStoreState {
  projects: ProjectMeta[];
  storageIssues: StorageIssue[];
  loaded: boolean;
  loading: boolean;
  error: string | null;

  refresh: () => Promise<void>;
  saveProject: (project: ProjectData) => Promise<SaveResult>;
  deleteProject: (id: string) => Promise<void>;
  duplicateProject: (id: string) => Promise<ProjectData | null>;
  renameProject: (id: string, name: string) => Promise<void>;
  openProject: (id: string) => Promise<LoadResult>;
  importProject: (file: File) => Promise<ImportResult>;
  exportProject: (project: ProjectData) => void;
  exportProjectScreenshot: (dataUrl: string, name: string) => void;
}

export const useProjectStore = create<ProjectStoreState>()((set, get) => ({
  projects: [],
  storageIssues: [],
  loaded: false,
  loading: false,
  error: null,

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const { projects, storageIssues } = await projectDb.listProjects();
      set({
        projects: projects.map(toMeta).sort((a, b) => b.updatedAt - a.updatedAt),
        storageIssues,
        loaded: true,
        loading: false,
      });
    } catch (error) {
      // Storage-level failure (e.g. IndexedDB unavailable): report, keep state.
      if (process.env.NODE_ENV === "development") {
        console.error("[projectDb] listProjects failed:", error);
      }
      set({ loading: false, error: "بارگذاری فهرست پروژه‌ها ناموفق بود" });
    }
  },

  saveProject: async (project) => {
    const saved: ProjectData = {
      ...project,
      meta: { ...project.meta, updatedAt: Date.now() },
      schemaVersion: SCHEMA_VERSION,
    };

    let result: SaveResult;
    try {
      result = await projectDb.putProject(saved);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("[projectDb] putProject failed:", error);
      }
      return {
        success: false,
        issues: [
          {
            path: "storage",
            code: "storage_error",
            message: "ذخیره‌سازی در حافظه مرورگر ناموفق بود؛ آخرین نسخه ذخیره‌شده حفظ شد",
          },
        ],
      };
    }

    if (!result.success) {
      if (process.env.NODE_ENV === "development") {
        console.error("[projectDb] rejected project data:", result.issues);
      }
      return result;
    }

    const exists = get().projects.some((p) => p.id === saved.meta.id);
    set({
      projects: exists
        ? get().projects.map((p) => (p.id === saved.meta.id ? toMeta(saved) : p))
        : [toMeta(saved), ...get().projects],
    });
    return result;
  },

  deleteProject: async (id) => {
    try {
      await projectDb.deleteProject(id);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("[projectDb] deleteProject failed:", error);
      }
      set({ error: "حذف پروژه ناموفق بود" });
      return;
    }
    set({
      projects: get().projects.filter((p) => p.id !== id),
      storageIssues: get().storageIssues.filter((issue) => issue.id !== id),
    });
  },

  duplicateProject: async (id) => {
    const loaded = await get().openProject(id);
    if (!loaded.success) return null;
    const source = loaded.project;
    const now = Date.now();
    const copy: ProjectData = {
      ...(JSON.parse(JSON.stringify(source)) as ProjectData),
      meta: {
        id: createId("project"),
        name: `${source.meta.name} (کپی)`,
        createdAt: now,
        updatedAt: now,
      },
      schemaVersion: SCHEMA_VERSION,
    };
    const saved = await get().saveProject(copy);
    return saved.success ? copy : null;
  },

  renameProject: async (id, name) => {
    const loaded = await get().openProject(id);
    if (!loaded.success) return;
    const updated: ProjectData = {
      ...loaded.project,
      meta: { ...loaded.project.meta, name, updatedAt: Date.now() },
    };
    const saved = await get().saveProject(updated);
    if (saved.success) {
      set({ projects: get().projects.map((p) => (p.id === id ? toMeta(updated) : p)) });
    }
  },

  openProject: (id) => projectDb.getProject(id),

  importProject: async (file) => {
    let text: string;
    try {
      text = await file.text();
    } catch {
      return { success: false, message: "خواندن فایل انتخاب‌شده ناموفق بود", repairs: [] };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { success: false, message: "فایل انتخاب‌شده JSON معتبر نیست", repairs: [] };
    }

    // Imported files are validated strictly — invalid data is rejected with a
    // meaningful message instead of being silently repaired or crashing.
    const validated = parseProjectData(parsed);
    if (!validated.success) {
      return {
        success: false,
        message: `ساختار پروژه نامعتبر است: ${formatIssues(validated.issues)}`,
        repairs: [],
      };
    }

    const now = Date.now();
    const imported: ProjectData = {
      ...validated.data,
      meta: {
        ...validated.data.meta,
        id: get().projects.some((p) => p.id === validated.data.meta.id) ? createId("project") : validated.data.meta.id,
        updatedAt: now,
      },
      schemaVersion: SCHEMA_VERSION,
    };
    const saved = await get().saveProject(imported);
    if (!saved.success) {
      return { success: false, message: `ذخیره پروژه واردشده ناموفق بود: ${formatIssues(saved.issues)}`, repairs: [] };
    }
    return {
      success: true,
      project: imported,
      message: "پروژه با موفقیت وارد شد",
      repairs: validated.repairs,
    };
  },

  exportProject: (project) => {
    downloadJson(project, `villacraft-${project.meta.name}.json`);
  },

  exportProjectScreenshot: (dataUrl, name) => {
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `villacraft-${name}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  },
}));
