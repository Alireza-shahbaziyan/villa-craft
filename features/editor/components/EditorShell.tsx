"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { LogOut, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/controls";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { useProjectStore } from "@/features/projects/stores/projectStore";
import { captureScreenshot } from "@/lib/three/screenshot";
import { formatIssues } from "@/lib/validators/project";
import { TopToolbar } from "@/features/editor/components/TopToolbar";
import { ObjectInspector } from "@/features/editor/components/ObjectInspector";
import { AssetLibrary } from "@/features/assets/components/AssetLibrary";
import { StatusBar } from "@/features/editor/components/StatusBar";
import { ProjectManager } from "@/features/editor/components/ProjectManager";
import { DrawingToolbar } from "@/features/editor/components/DrawingToolbar";
import { useEditorHotkeys } from "@/features/editor/hooks/useEditorHotkeys";

const Viewport = dynamic(() => import("@/features/viewport/components/Viewport"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#12161b] text-sm text-slate-500">
      در حال آماده‌سازی صحنه سه‌بعدی…
    </div>
  ),
});

interface EditorShellProps {
  onNewProject: () => void;
}

export function EditorShell({ onNewProject }: EditorShellProps) {
  const previewMode = useEditorStore((state) => state.previewMode);
  const setPreviewMode = useEditorStore((state) => state.setPreviewMode);
  const activeTool = useEditorStore((state) => state.activeTool);
  const cameraMode = useEditorStore((state) => state.cameraMode);
  const statusMessage = useEditorStore((state) => state.statusMessage);
  const [projectsOpen, setProjectsOpen] = useState(false);

  const handleSave = useCallback(() => {
    const state = useEditorStore.getState();
    const project = state.project;
    if (!project) return;
    const thumbnail = captureScreenshot({
      view: "current",
      scale: 0.35,
      plotSize: { width: project.plot.width, length: project.plot.length },
    });
    void useProjectStore
      .getState()
      .saveProject({
        ...project,
        meta: { ...project.meta, thumbnail: thumbnail ?? project.meta.thumbnail },
      })
      .then((result) => {
        if (result.success) {
          state.setStatus("پروژه با موفقیت ذخیره شد");
        } else {
          state.setStatus(`ذخیره پروژه ناموفق بود: ${formatIssues(result.issues)}`);
        }
      })
      .catch(() => {
        // Defensive: saveProject never rejects, but never let a save crash the editor.
        state.setStatus("ذخیره پروژه ناموفق بود");
      });
  }, []);

  const handleExportJson = useCallback(() => {
    const project = useEditorStore.getState().project;
    if (!project) return;
    useProjectStore.getState().exportProject({
      ...project,
      meta: { ...project.meta, updatedAt: Date.now() },
    });
    useEditorStore.getState().setStatus("فایل JSON پروژه دانلود شد");
  }, []);

  useEditorHotkeys({ onSave: handleSave });

  return (
    <div className="flex h-full w-full flex-col">
      {!previewMode && (
        <TopToolbar
          onSave={handleSave}
          onOpenProjects={() => setProjectsOpen(true)}
          onExportJson={handleExportJson}
        />
      )}

      <div className="flex min-h-0 flex-1">
        {!previewMode && <ObjectInspector />}

        {/* main viewport */}
        <div id="viewport-root" className="relative min-w-0 flex-1">
          <Viewport />

          {/* contextual drawing toolbar (walls & water channels) */}
          {(activeTool === "wall" || activeTool === "channel") && !previewMode && <DrawingToolbar />}

          {/* first person hint */}
          {cameraMode === "firstPerson" && !previewMode && (
            <div className="absolute right-4 top-4 z-10 rounded-xl border border-[#2b3540] bg-[#181d24]/95 px-4 py-3 text-xs leading-6 text-slate-300 shadow-xl">
              <div className="mb-1 font-bold text-[#7cc0ff]">حالت حرکت اول‌شخص</div>
              <div>برای قفل نشانگر، روی صحنه کلیک کنید</div>
              <div>WASD / فلش‌ها: حرکت — Shift: دویدن — E/Q: ارتفاع</div>
              <div>Esc: خروج از قفل نشانگر</div>
            </div>
          )}

          {/* status toast */}
          {statusMessage && (
            <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-xl border border-emerald-500/30 bg-[#123124]/90 px-4 py-2 text-xs text-emerald-200 shadow-xl">
              {statusMessage}
            </div>
          )}

          {/* preview mode floating controls */}
          {previewMode && (
            <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
              <Button
                variant="outline"
                className="!px-3 !py-1.5 text-xs"
                icon={<RotateCw className="h-3.5 w-3.5" />}
                onClick={() => {
                  const state = useEditorStore.getState();
                  const autoRotate = state.project?.settings.autoRotate ?? false;
                  state.setSettings({ autoRotate: !autoRotate });
                }}
              >
                چرخش خودکار
              </Button>
              <Button
                variant="primary"
                className="!px-3 !py-1.5 text-xs"
                icon={<LogOut className="h-3.5 w-3.5" />}
                onClick={() => setPreviewMode(false)}
              >
                خروج از پیش‌نمایش
              </Button>
            </div>
          )}
        </div>

        {!previewMode && <AssetLibrary />}
      </div>

      {!previewMode && <StatusBar />}

      <ProjectManager
        open={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        onNewProject={() => {
          setProjectsOpen(false);
          onNewProject();
        }}
      />
    </div>
  );
}
