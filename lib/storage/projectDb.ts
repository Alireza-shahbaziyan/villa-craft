import type { ProjectData } from "@/types";
import { parseProjectData } from "@/lib/validators/project";
import type { LoadResult, SaveResult, StorageIssue } from "@/features/projects/types";

/**
 * Project persistence backed by IndexedDB, with a localStorage fallback
 * for restricted browser contexts. All validation goes through safeParse:
 * nothing is ever thrown at callers and unreadable records are reported
 * (never silently deleted).
 */

const DB_NAME = "villacraft";
const DB_VERSION = 1;
const STORE_NAME = "projects";
const FALLBACK_PREFIX = "villacraft:project:";

/** Last-resort storage (e.g. non-browser environments and tests). */
const memoryStore = new Map<string, string>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined" && indexedDB !== null;
}

function hasLocalStorage(): boolean {
  return typeof localStorage !== "undefined" && localStorage !== null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "meta.id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

function readFallbackKeys(): string[] {
  const keys: string[] = [];
  if (hasLocalStorage()) {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(FALLBACK_PREFIX)) keys.push(key);
    }
  }
  return [...new Set([...keys, ...memoryStore.keys()])];
}

function readFallbackValue(key: string): string | null {
  return (hasLocalStorage() ? localStorage.getItem(key) : null) ?? memoryStore.get(key) ?? null;
}

function describeRawRecord(raw: string): { id: string; name: string } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      const meta = (parsed as { meta?: unknown }).meta;
      if (typeof meta === "object" && meta !== null) {
        const { id, name } = meta as { id?: unknown; name?: unknown };
        return {
          id: typeof id === "string" && id ? id : "نامشخص",
          name: typeof name === "string" && name ? name : "پروژه بدون نام",
        };
      }
    }
  } catch {
    /* fall through */
  }
  return { id: "نامشخص", name: "پروژه خراب" };
}

/** Loads and repairs one raw record; returns structured issues instead of throwing. */
function loadRecord(raw: string): LoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      success: false,
      issues: [{ path: "root", code: "invalid_json", message: "محتوای ذخیره‌شده JSON معتبر نیست" }],
    };
  }
  // Stored records may predate current limits; repair keeps them loadable.
  const result = parseProjectData(parsed, { repair: true });
  if (result.success) {
    return { success: true, project: result.data, repairs: result.repairs };
  }
  return { success: false, issues: result.issues };
}

export const projectDb = {
  async listProjects(): Promise<{ projects: ProjectData[]; storageIssues: StorageIssue[] }> {
    const projects: ProjectData[] = [];
    const storageIssues: StorageIssue[] = [];

    const collect = (raw: string) => {
      const result = loadRecord(raw);
      if (result.success) {
        projects.push(result.project);
      } else {
        const { id, name } = describeRawRecord(raw);
        storageIssues.push({ id, name, issues: result.issues });
      }
    };

    if (hasIndexedDb()) {
      const db = await openDb();
      const records: string[] = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const request = tx.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => resolve((request.result as unknown[]).map((entry) => JSON.stringify(entry)));
        request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"));
      });
      for (const raw of records) collect(raw);
    } else {
      for (const key of readFallbackKeys()) collect(readFallbackValue(key) ?? "");
    }

    return { projects, storageIssues };
  },

  async getProject(id: string): Promise<LoadResult> {
    let raw: string | null = null;
    if (hasIndexedDb()) {
      const db = await openDb();
      raw = await new Promise<string | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const request = tx.objectStore(STORE_NAME).get(id);
        request.onsuccess = () => resolve(request.result ? JSON.stringify(request.result) : null);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB read failed"));
      });
    } else {
      raw = readFallbackValue(FALLBACK_PREFIX + id);
    }

    if (raw === null) {
      return {
        success: false,
        issues: [{ path: "meta.id", code: "not_found", message: "پروژه موردنظر یافت نشد" }],
      };
    }
    return loadRecord(raw);
  },

  /** Validates strictly and writes atomically; invalid data is never persisted. */
  async putProject(project: ProjectData): Promise<SaveResult> {
    const validated = parseProjectData(project);
    if (!validated.success) {
      return { success: false, issues: validated.issues };
    }

    if (hasIndexedDb()) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(validated.data);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
        tx.onabort = () => reject(tx.error ?? new Error("IndexedDB write aborted"));
      });
    } else {
      const key = FALLBACK_PREFIX + validated.data.meta.id;
      memoryStore.set(key, JSON.stringify(validated.data));
      if (hasLocalStorage()) localStorage.setItem(key, JSON.stringify(validated.data));
    }

    return { success: true, repairs: validated.repairs };
  },

  async deleteProject(id: string): Promise<void> {
    if (hasIndexedDb()) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB delete failed"));
      });
    } else {
      memoryStore.delete(FALLBACK_PREFIX + id);
      if (hasLocalStorage()) localStorage.removeItem(FALLBACK_PREFIX + id);
    }
  },
};
