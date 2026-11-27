"use client";

import { useCallback, useEffect, useRef } from "react";
import type { ProjectData } from "@/types";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { useProjectStore } from "@/features/projects/stores/projectStore";
import { formatIssues } from "@/lib/validators/project";
import { SetupScreen } from "@/features/editor/components/SetupScreen";
import { EditorShell } from "@/features/editor/components/EditorShell";

const AUTOSAVE_DELAY_MS = 5000;
const STATUS_CLEAR_MS = 3500;

/**
 * Client-side application root: shows the project setup screen until a
 * project is loaded, then the full editor. Handles autosave and toast life.
 */
export function AppRoot() {
  const project = useEditorStore((state) => state.project);
  const closeProject = useEditorStore((state) => state.closeProject);
  const statusMessage = useEditorStore((state) => state.statusMessage);
  const projectId = project?.meta.id ?? null;
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Exact project snapshot that already failed to save (blocks repeat errors). */
  const failedSnapshot = useRef<ProjectData | null>(null);

  const runAutosave = useCallback(async (snapshot: ProjectData) => {
    try {
      const result = await useProjectStore.getState().saveProject(snapshot);
      if (result.success) {
        failedSnapshot.current = null;
        return;
      }
      // Recoverable validation failure: report once, keep the editor alive and
      // keep the last successfully saved project in storage untouched.
      if (failedSnapshot.current !== snapshot) {
        failedSnapshot.current = snapshot;
        if (process.env.NODE_ENV === "development") {
          console.error("[autosave] rejected project data:", result.issues);
        }
        useEditorStore.setState({
          statusMessage: `ذخیره خودکار ناموفق: ${formatIssues(result.issues)}`,
        });
      }
    } catch (error) {
      // Defensive: autosave must never throw unhandled.
      if (process.env.NODE_ENV === "development") {
        console.error("[autosave] unexpected failure:", error);
      }
      if (failedSnapshot.current !== snapshot) {
        failedSnapshot.current = snapshot;
        useEditorStore.setState({ statusMessage: "ذخیره خودکار ناموفق بود؛ تغییرات بعدی دوباره تلاش می‌شود" });
      }
    }
  }, []);

  // Autosave: persist the project shortly after any scene change.
  useEffect(() => {
    if (!projectId) return;
    const unsubscribe = useEditorStore.subscribe(
      (state) => state.project,
      (current) => {
        if (!current || current.meta.id !== projectId) return;
        // Never re-arm autosave for the exact snapshot that already failed —
        // the next real change produces a new object and retries naturally.
        if (failedSnapshot.current === current) return;
        if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
        autosaveTimer.current = setTimeout(() => {
          void runAutosave(current);
        }, AUTOSAVE_DELAY_MS);
      },
    );
    return () => {
      unsubscribe();
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, [projectId, runAutosave]);

  // Auto-hide the status toast.
  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => useEditorStore.setState({ statusMessage: null }), STATUS_CLEAR_MS);
    return () => clearTimeout(timer);
  }, [statusMessage]);

  if (!project) {
    return <SetupScreen />;
  }

  return <EditorShell onNewProject={closeProject} />;
}
