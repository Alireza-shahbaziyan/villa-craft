"use client";

import { useMemo } from "react";
import { Check, CornerDownLeft, Eraser, Magnet, Move3d, Plus, Ruler, Spline, X } from "lucide-react";
import type { ChannelDraft, MaterialPresetId, WallDraft } from "@/types";
import { MATERIAL_PRESET_IDS } from "@/types";
import { Button, ColorField, Divider, NumberField, SelectField, Toggle } from "@/components/ui/controls";
import { MATERIAL_LABELS } from "@/lib/three/materials";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { isPolylineObject, worldPolylineLength, lastSegmentLength, getWorldPoints } from "@/lib/utils/polylines";
import { formatMeters } from "@/lib/utils/math";
import { PARAM_LIMITS, clampParam } from "@/lib/validators/limits";

const MATERIAL_OPTIONS = MATERIAL_PRESET_IDS.map((id) => ({ value: id, label: MATERIAL_LABELS[id] }));

/**
 * CAD-style contextual toolbar for the wall / water-channel drawing tools:
 * live measurements, continuous extension, segment undo, polygon closing,
 * snapping toggles and segment parameters.
 */
export function DrawingToolbar() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const drawingPoints = useEditorStore((state) => state.drawingPoints);
  const drawingCursor = useEditorStore((state) => state.drawingCursor);
  const drawingTargetId = useEditorStore((state) => state.drawingTargetId);
  const settings = useEditorStore((state) => state.project?.settings);
  const selectedObjects = useEditorStore((state) => {
    const selectedIds = state.selectedIds;
    return (state.project?.objects ?? []).filter((o) => selectedIds.includes(o.id));
  });

  const isWall = activeTool === "wall";
  const isChannel = activeTool === "channel";
  const drawingActive = (isWall || isChannel) && (drawingPoints.length > 0 || drawingTargetId !== null);

  const extendable = useMemo(
    () =>
      selectedObjects.find(
        (object) =>
          isPolylineObject(object) &&
          ((isWall && object.kind === "wall") || (isChannel && object.kind === "waterChannel")),
      ),
    [selectedObjects, isWall, isChannel],
  );

  if (!isWall && !isChannel) return null;

  return (
    <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 w-[min(92vw,860px)] -translate-x-1/2">
      <div className="rounded-2xl border border-[#2b3540] bg-[#181d24]/95 p-3 shadow-2xl" dir="rtl">
        {/* header: tool + live measurements */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Spline className={`h-4 w-4 ${isWall ? "text-amber-300" : "text-sky-300"}`} />
            {isWall ? "دیوارکشی — ترسیم پیوسته" : "آبراه‌کشی — ترسیم پیوسته"}
            {drawingTargetId && (
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
                در حال امتداد مسیر موجود
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <span>
              نقاط: <span className="font-bold text-slate-100">{drawingPoints.length}</span>
            </span>
            {drawingPoints.length >= 1 && drawingCursor && (
              <span>
                طول بخش جاری:{" "}
                <span className="font-bold text-amber-200">
                  {formatMeters(lastSegmentLength([...drawingPoints, drawingCursor]))}
                </span>
              </span>
            )}
            {drawingPoints.length >= 1 && (
              <span>
                طول کل مسیر:{" "}
                <span className="font-bold text-amber-200">
                  {formatMeters(
                    worldPolylineLength(drawingCursor ? [...drawingPoints, drawingCursor] : drawingPoints),
                  )}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* snapping toggles */}
        <div className="mb-2 flex flex-wrap items-center gap-3 rounded-xl bg-[#12161b]/60 px-3 py-1.5">
          <Toggle
            label="چسبیدن به شبکه"
            checked={settings?.snapToGrid ?? true}
            onCommit={(value) => useEditorStore.getState().setSettings({ snapToGrid: value })}
          />
          <Toggle
            label="چسبیدن به زاویه (۴۵°)"
            checked={settings?.snapToAngle ?? true}
            onCommit={(value) => useEditorStore.getState().setSettings({ snapToAngle: value })}
          />
          <Toggle
            label="چسبیدن به نقاط انتهایی"
            checked={settings?.snapToPoints ?? true}
            onCommit={(value) => useEditorStore.getState().setSettings({ snapToPoints: value })}
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {/* segment parameters */}
          {isWall ? <WallParams /> : <ChannelParams />}

          <Divider />

          {/* actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              className="!px-2.5 !py-1.5 text-xs"
              icon={<Plus className="h-3.5 w-3.5" />}
              disabled={!drawingCursor}
              onClick={() => {
                const cursor = useEditorStore.getState().drawingCursor;
                if (cursor) useEditorStore.getState().addDrawingPoint(cursor);
              }}
            >
              افزودن بخش
            </Button>
            <Button
              variant="outline"
              className="!px-2.5 !py-1.5 text-xs"
              icon={<Eraser className="h-3.5 w-3.5" />}
              disabled={drawingPoints.length <= (drawingTargetId ? 2 : 1)}
              onClick={() => useEditorStore.getState().removeLastDrawingPoint()}
            >
              بازگردانی آخرین بخش
            </Button>
            <Button
              variant="outline"
              className="!px-2.5 !py-1.5 text-xs"
              icon={<Magnet className="h-3.5 w-3.5" />}
              disabled={drawingPoints.length < 3}
              onClick={() => useEditorStore.getState().closeDrawing()}
            >
              بستن چندضلعی
            </Button>
            <Button
              variant="primary"
              className="!px-3 !py-1.5 text-xs"
              icon={<Check className="h-3.5 w-3.5" />}
              disabled={drawingPoints.length < 2}
              onClick={() => useEditorStore.getState().finishDrawing()}
            >
              پایان ترسیم (Enter)
            </Button>
            <Button
              variant="ghost"
              className="!px-2.5 !py-1.5 text-xs"
              icon={<X className="h-3.5 w-3.5" />}
              onClick={() => useEditorStore.getState().cancelDrawing()}
            >
              انصراف (Esc)
            </Button>
          </div>
        </div>

        {/* extend action stays available after finishing */}
        {!drawingActive && extendable && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#2b3540] bg-[#12161b]/60 px-3 py-2">
            <span className="text-[11px] text-slate-400">
              مسیر انتخاب‌شده: <span className="text-slate-200">{extendable.name}</span> — طول فعلی{" "}
              <span className="text-amber-200">
                {formatMeters(worldPolylineLength(getWorldPoints(extendable)))}
              </span>
            </span>
            <Button
              variant="primary"
              className="!px-3 !py-1.5 text-xs"
              icon={<CornerDownLeft className="h-3.5 w-3.5" />}
              onClick={() => useEditorStore.getState().startExtendDrawing(extendable.id)}
            >
              افزودن ادامه مسیر از انتها
            </Button>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-center gap-3 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Ruler className="h-3 w-3" /> کلیک روی زمین = افزودن بخش
        </span>
        <span className="inline-flex items-center gap-1">
          <Move3d className="h-3 w-3" /> Shift+کلیک = چند انتخابی
        </span>
        <span>Backspace = حذف آخرین بخش</span>
      </div>
    </div>
  );
}

function WallParams() {
  const draft = useEditorStore((state) => state.draftWall);
  const setDraft = useEditorStore((state) => state.setDraftWall);

  const patch = (value: Partial<WallDraft>) => setDraft(value);

  return (
    <>
      <div className="w-24">
        <NumberField
          label="ارتفاع"
          suffix="متر"
          step={0.1}
          value={draft.height}
          onCommit={(value) => patch({ height: clampParam(value, { min: 0.3, max: 50 }) })}
        />
      </div>
      <div className="w-24">
        <NumberField
          label="ضخامت"
          suffix="متر"
          step={0.05}
          value={draft.thickness}
          onCommit={(value) => patch({ thickness: clampParam(value, PARAM_LIMITS.thickness) })}
        />
      </div>
      <div className="w-32">
        <SelectField
          label="مصالح"
          value={draft.material}
          onCommit={(value) => patch({ material: value as MaterialPresetId })}
          options={MATERIAL_OPTIONS}
        />
      </div>
      <div className="w-24">
        <ColorField label="رنگ" value={draft.color} onCommit={(value) => patch({ color: value })} />
      </div>
    </>
  );
}

function ChannelParams() {
  const draft = useEditorStore((state) => state.draftChannel);
  const setDraft = useEditorStore((state) => state.setDraftChannel);

  const patch = (value: Partial<ChannelDraft>) => setDraft(value);

  return (
    <>
      <div className="w-24">
        <NumberField
          label="عرض آبراه"
          suffix="متر"
          step={0.1}
          value={draft.width}
          onCommit={(value) => patch({ width: clampParam(value, PARAM_LIMITS.channelWidth) })}
        />
      </div>
      <div className="w-24">
        <NumberField
          label="عمق"
          suffix="متر"
          step={0.05}
          value={draft.depth}
          onCommit={(value) => patch({ depth: clampParam(value, PARAM_LIMITS.depth) })}
        />
      </div>
      <div className="w-24">
        <NumberField
          label="ضخامت جداره"
          suffix="متر"
          step={0.05}
          value={draft.thickness}
          onCommit={(value) => patch({ thickness: clampParam(value, PARAM_LIMITS.thickness) })}
        />
      </div>
      <div className="w-32">
        <SelectField
          label="مصالح جداره"
          value={draft.material}
          onCommit={(value) => patch({ material: value as MaterialPresetId })}
          options={MATERIAL_OPTIONS}
        />
      </div>
      <div className="w-24">
        <ColorField label="رنگ" value={draft.color} onCommit={(value) => patch({ color: value })} />
      </div>
    </>
  );
}
