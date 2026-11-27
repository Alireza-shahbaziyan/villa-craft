"use client";

import { useMemo } from "react";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { computeLandUsage, distanceToPlotBoundary, getObjectFootprint } from "@/lib/utils/measurements";
import { formatNumber, formatSquareMeters } from "@/lib/utils/math";
import type { CameraMode, ToolId } from "@/types";

const TOOL_LABELS: Record<ToolId, string> = {
  select: "انتخاب",
  move: "جابجایی",
  rotate: "چرخش",
  scale: "مقیاس",
  wall: "دیوارکشی",
  channel: "آبراه‌کشی",
};

const TOOL_HINTS: Record<ToolId, string> = {
  select: "برای انتخاب کلیک کنید • با Shift انتخاب چندگانه • کشیدن برای جابجایی",
  move: "برای جابجایی از دسته‌گیر روی شیء استفاده کنید",
  rotate: "دسته‌گیر چرخش را بکشید",
  scale: "دسته‌گیر مقیاس را بکشید",
  wall: "روی زمین کلیک کنید تا نقاط دیوار ثبت شود • Enter برای پایان • Esc برای انصراف",
  channel: "روی زمین کلیک کنید تا نقاط آبراه ثبت شود • Enter برای پایان • Esc برای انصراف",
};

const CAMERA_LABELS: Record<CameraMode, string> = {
  orbit: "چرخشی",
  top: "بالا",
  perspective: "پرسپکتیو",
  firstPerson: "اول‌شخص",
};

export function StatusBar() {
  const project = useEditorStore((state) => state.project);
  const activeTool = useEditorStore((state) => state.activeTool);
  const cameraMode = useEditorStore((state) => state.cameraMode);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const statusMessage = useEditorStore((state) => state.statusMessage);
  const drawingPoints = useEditorStore((state) => state.drawingPoints);

  const usage = useMemo(
    () => (project ? computeLandUsage(project.plot, project.objects) : null),
    [project],
  );

  if (!project || !usage) return null;

  const selected = project.objects.find((object) => object.id === selectedIds[0]);

  return (
    <footer className="flex h-9 shrink-0 items-center justify-between gap-4 border-t border-[#2b3540] bg-[#181d24] px-4 text-[11px] text-slate-400">
      <div className="flex items-center gap-4">
        <span>
          زمین: <span className="font-semibold text-slate-200">{formatSquareMeters(usage.plotArea)}</span>
        </span>
        <span>
          اشغال‌شده: <span className="font-semibold text-emerald-300">{formatSquareMeters(usage.occupiedArea)}</span>
        </span>
        <span>
          باقی‌مانده: <span className="font-semibold text-sky-300">{formatSquareMeters(usage.remainingArea)}</span>
        </span>
        <span>
          اشیاء: <span className="font-semibold text-slate-200">{usage.objectCount}</span>
        </span>
        {selected && (
          <span>
            انتخاب‌شده:{" "}
            <span className="font-semibold text-amber-200">
              {selected.name} ({formatNumber(getObjectFootprint(selected))} م²)
            </span>
          </span>
        )}
        {selected && (
          <span>
            فاصله تا مرز:{" "}
            <span className="font-semibold text-amber-200">
              {formatNumber(distanceToPlotBoundary(selected.position, project.plot))} م
            </span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        {statusMessage && <span className="text-emerald-300">{statusMessage}</span>}
        {(activeTool === "wall" || activeTool === "channel") && (
          <span className="text-amber-200">نقاط ثبت‌شده: {drawingPoints.length}</span>
        )}
        <span className="text-slate-500">{TOOL_HINTS[activeTool]}</span>
        <span>
          ابزار: <span className="font-semibold text-slate-200">{TOOL_LABELS[activeTool]}</span>
        </span>
        <span>
          دوربین: <span className="font-semibold text-slate-200">{CAMERA_LABELS[cameraMode]}</span>
        </span>
      </div>
    </footer>
  );
}
