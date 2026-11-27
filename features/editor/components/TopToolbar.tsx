"use client";

import { useState, type ReactNode } from "react";
import {
  BrickWall,
  Camera,
  ChevronDown,
  Compass,
  Droplets,
  Download,
  FolderOpen,
  Grid3x3,
  ImageDown,
  Magnet,
  Map,
  Maximize2,
  Minimize2,
  MousePointer2,
  Move,
  PersonStanding,
  Redo2,
  RotateCw,
  Ruler,
  Save,
  Scaling,
  Trash,
  Undo2,
  Video,
} from "lucide-react";
import type { CameraMode, ToolId } from "@/types";
import { Divider, IconButton, TextField } from "@/components/ui/controls";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { captureScreenshot, downloadDataUrl } from "@/lib/three/screenshot";

interface TopToolbarProps {
  onSave: () => void;
  onOpenProjects: () => void;
  onExportJson: () => void;
}

const TOOLS: Array<{ id: ToolId; label: string; shortcut: string; icon: typeof MousePointer2 }> = [
  { id: "select", label: "انتخاب", shortcut: "V", icon: MousePointer2 },
  { id: "move", label: "جابجایی", shortcut: "M", icon: Move },
  { id: "rotate", label: "چرخش", shortcut: "R", icon: RotateCw },
  { id: "scale", label: "مقیاس", shortcut: "S", icon: Scaling },
  { id: "wall", label: "دیوارکشی", shortcut: "W", icon: BrickWall },
  { id: "channel", label: "آبراه", shortcut: "C", icon: Droplets },
];

const CAMERA_MODES: Array<{ id: CameraMode; label: string; icon: typeof Compass }> = [
  { id: "orbit", label: "چرخشی", icon: Compass },
  { id: "top", label: "نمای بالا", icon: Map },
  { id: "perspective", label: "پرسپکتیو", icon: Video },
  { id: "firstPerson", label: "اول‌شخص", icon: PersonStanding },
];

export function TopToolbar({ onSave, onOpenProjects, onExportJson }: TopToolbarProps) {
  const project = useEditorStore((state) => state.project);
  const activeTool = useEditorStore((state) => state.activeTool);
  const cameraMode = useEditorStore((state) => state.cameraMode);
  const previewMode = useEditorStore((state) => state.previewMode);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const setTool = useEditorStore((state) => state.setTool);
  const setCameraMode = useEditorStore((state) => state.setCameraMode);
  const setPreviewMode = useEditorStore((state) => state.setPreviewMode);
  const setSettings = useEditorStore((state) => state.setSettings);
  const renameProject = useEditorStore((state) => state.renameProject);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);
  const removeObjects = useEditorStore((state) => state.removeObjects);
  const [exportOpen, setExportOpen] = useState(false);

  if (!project) return null;
  const { settings } = project;

  const capture = (view: "current" | "top", scale: number, suffix: string) => {
    const dataUrl = captureScreenshot({
      view,
      scale,
      plotSize: { width: project.plot.width, length: project.plot.length },
    });
    if (dataUrl) {
      downloadDataUrl(dataUrl, `villacraft-${project.meta.name}-${suffix}.png`);
      useEditorStore.getState().setStatus("تصویر خروجی ذخیره شد");
    } else {
      useEditorStore.getState().setStatus("تصویربرداری ناموفق بود؛ دوباره تلاش کنید");
    }
    setExportOpen(false);
  };

  return (
    <header className="flex h-13 shrink-0 items-center gap-1.5 border-b border-[#2b3540] bg-[#181d24] px-3" dir="rtl">
      {/* project name */}
      <div className="w-52">
        <TextField
          value={project.meta.name}
          onCommit={(value) => renameProject(value.trim() || project.meta.name)}
          className="!py-1 text-xs"
          aria-label="نام پروژه"
        />
      </div>

      <IconButton label="ذخیره پروژه (Ctrl+S)" onClick={onSave}>
        <Save className="h-4 w-4" />
      </IconButton>
      <IconButton label="مدیریت پروژه‌ها" onClick={onOpenProjects}>
        <FolderOpen className="h-4 w-4" />
      </IconButton>
      <IconButton label="خروجی JSON" onClick={onExportJson}>
        <Download className="h-4 w-4" />
      </IconButton>

      <Divider />

      <IconButton label="بازگردانی (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
        <Undo2 className="h-4 w-4" />
      </IconButton>
      <IconButton label="انجام دوباره (Ctrl+Y)" onClick={redo} disabled={!canRedo}>
        <Redo2 className="h-4 w-4" />
      </IconButton>

      <Divider />

      {TOOLS.map((tool) => (
        <IconButton
          key={tool.id}
          label={`${tool.label} (${tool.shortcut})`}
          active={activeTool === tool.id}
          onClick={() => setTool(tool.id)}
        >
          <tool.icon className="h-4 w-4" />
        </IconButton>
      ))}

      <IconButton
        label="حذف انتخاب‌شده (Delete)"
        onClick={() => removeObjects(selectedIds)}
        disabled={selectedIds.length === 0}
        className="text-red-400"
      >
        <Trash className="h-4 w-4" />
      </IconButton>

      <Divider />

      <IconButton
        label="نمایش شبکه متریک"
        active={settings.showGrid}
        onClick={() => setSettings({ showGrid: !settings.showGrid })}
      >
        <Grid3x3 className="h-4 w-4" />
      </IconButton>
      <IconButton
        label="چسبیدن به شبکه"
        active={settings.snapToGrid}
        onClick={() => setSettings({ snapToGrid: !settings.snapToGrid })}
      >
        <Magnet className="h-4 w-4" />
      </IconButton>
      <IconButton
        label="نمایش اندازه‌گیری‌ها"
        active={settings.showMeasurements}
        onClick={() => setSettings({ showMeasurements: !settings.showMeasurements })}
      >
        <Ruler className="h-4 w-4" />
      </IconButton>

      <Divider />

      {CAMERA_MODES.map((mode) => (
        <IconButton
          key={mode.id}
          label={`دوربین: ${mode.label}`}
          active={cameraMode === mode.id}
          onClick={() => setCameraMode(mode.id)}
        >
          <mode.icon className="h-4 w-4" />
        </IconButton>
      ))}

      <Divider />

      {/* screenshot / export menu */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setExportOpen((open) => !open)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-sm text-slate-300 transition-colors hover:bg-[#27313b]"
        >
          <Camera className="h-4 w-4" />
          <span className="text-xs">خروجی تصویر</span>
          <ChevronDown className="h-3 w-3" />
        </button>
        {exportOpen && (
          <>
            <div className="fixed inset-0 z-20" onMouseDown={() => setExportOpen(false)} />
            <div className="absolute left-0 top-11 z-30 w-52 rounded-xl border border-[#2b3540] bg-[#1f262e] p-1.5 shadow-2xl">
              <ExportItem icon={<Camera className="h-3.5 w-3.5" />} label="عکس از زاویه فعلی" onClick={() => capture("current", 1, "perspective")} />
              <ExportItem icon={<ImageDown className="h-3.5 w-3.5" />} label="پلن از نمای بالا" onClick={() => capture("top", 1, "plan")} />
              <ExportItem icon={<Camera className="h-3.5 w-3.5" />} label="عکس با وضوح بالا (۲×)" onClick={() => capture("current", 2, "highres")} />
              <ExportItem
                icon={<ImageDown className="h-3.5 w-3.5" />}
                label="پلن با وضوح بالا (۲×)"
                onClick={() => capture("top", 2, "plan-highres")}
              />
            </div>
          </>
        )}
      </div>

      <IconButton
        label={previewMode ? "خروج از حالت پیش‌نمایش" : "حالت پیش‌نمایش تمام‌صفحه"}
        active={previewMode}
        onClick={() => setPreviewMode(!previewMode)}
      >
        {previewMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </IconButton>
    </header>
  );
}

function ExportItem({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs text-slate-300 transition-colors hover:bg-[#27313b]"
    >
      {icon}
      {label}
    </button>
  );
}
