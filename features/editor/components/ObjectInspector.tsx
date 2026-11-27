"use client";

import { useMemo, type ReactNode } from "react";
import { Box, Copy, CornerDownLeft, Group, RefreshCw, Ruler, Trash, Ungroup } from "lucide-react";
import type { MaterialPresetId, ObjectParams, SceneObject, Vec3 } from "@/types";
import { MATERIAL_PRESET_IDS } from "@/types";
import { Button, ColorField, NumberField, SelectField, TextField, Toggle } from "@/components/ui/controls";
import { MATERIAL_LABELS } from "@/lib/three/materials";
import { PARAM_LIMITS, clampDimension, clampParam } from "@/lib/validators/limits";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import {
  computeLandUsage,
  distanceToPlotBoundary,
  getPlotBounds,
  getObjectFootprint,
} from "@/lib/utils/measurements";
import { formatNumber, formatSquareMeters, polylineLength } from "@/lib/utils/math";

const AXIS_FIELDS: Array<{ key: keyof Vec3; label: string }> = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "z", label: "Z" },
];

export function ObjectInspector() {
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const objects = useEditorStore((state) => state.project?.objects ?? []);

  const selected = useMemo(
    () => objects.filter((object) => selectedIds.includes(object.id)),
    [objects, selectedIds],
  );

  return (
    <aside className="flex h-full w-[310px] shrink-0 flex-col border-l border-[#2b3540] bg-[#181d24]">
      <div className="flex items-center gap-2 border-b border-[#2b3540] px-4 py-3">
        <Box className="h-4.5 w-4.5 text-[#e2b23c]" />
        <h2 className="text-sm font-bold text-slate-100">بازرس اشیاء</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {selected.length === 0 ? <PlotPanel /> : selected.length === 1 ? <SingleObjectPanel object={selected[0]} /> : <MultiSelectionPanel objects={selected} />}
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Single object                                                       */
/* ------------------------------------------------------------------ */

function SingleObjectPanel({ object }: { object: SceneObject }) {
  const updateObject = useEditorStore((state) => state.updateObject);
  const removeObjects = useEditorStore((state) => state.removeObjects);
  const duplicateObjects = useEditorStore((state) => state.duplicateObjects);
  const ungroupObjects = useEditorStore((state) => state.ungroupObjects);

  const patch = (field: string, value: Partial<SceneObject>) => {
    updateObject(object.id, value, { coalesceKey: `field:${object.id}:${field}` });
  };
  const patchParams = (field: string, value: Partial<ObjectParams>) => {
    updateObject(object.id, { params: value }, { coalesceKey: `field:${object.id}:${field}` });
  };

  return (
    <div className="flex flex-col gap-4">
      <TextField label="نام شیء" value={object.name} onCommit={(value) => patch("name", { name: value })} />

      <Section title="موقعیت">
        {AXIS_FIELDS.map((axis) => (
          <NumberField
            key={`pos-${axis.key}`}
            label={`موقعیت ${axis.label}`}
            suffix="متر"
            step={0.1}
            value={object.position[axis.key]}
            onCommit={(value) => patch(`pos-${axis.key}`, { position: { ...object.position, [axis.key]: value } })}
          />
        ))}
      </Section>

      <Section title="چرخش">
        {AXIS_FIELDS.map((axis) => (
          <NumberField
            key={`rot-${axis.key}`}
            label={`چرخش ${axis.label}`}
            suffix="درجه"
            step={5}
            value={object.rotation[axis.key]}
            onCommit={(value) => patch(`rot-${axis.key}`, { rotation: { ...object.rotation, [axis.key]: value } })}
          />
        ))}
      </Section>

      <Section title="ابعاد">
        {AXIS_FIELDS.map((axis) => (
          <NumberField
            key={`scale-${axis.key}`}
            label={`مقیاس ${axis.label}`}
            step={0.05}
            value={object.scale[axis.key]}
            onCommit={(value) =>
              patch(`scale-${axis.key}`, {
                scale: { ...object.scale, [axis.key]: clampParam(value, { min: 0.01, max: 100 }) },
              })
            }
          />
        ))}
        <NumberField
          label="عرض"
          suffix="متر"
          step={0.1}
          value={object.dimensions.width}
          onCommit={(value) =>
            patch("width", {
              dimensions: { ...object.dimensions, width: clampDimension(object.kind, "width", value) },
            })
          }
        />
        <NumberField
          label="طول"
          suffix="متر"
          step={0.1}
          value={object.dimensions.length}
          onCommit={(value) =>
            patch("length", {
              dimensions: { ...object.dimensions, length: clampDimension(object.kind, "length", value) },
            })
          }
        />
        <NumberField
          label="ارتفاع"
          suffix="متر"
          step={0.1}
          value={object.dimensions.height}
          onCommit={(value) =>
            patch("height", {
              dimensions: { ...object.dimensions, height: clampDimension(object.kind, "height", value) },
            })
          }
        />
        <Metrics object={object} />
      </Section>

      <Section title="مصالح و رنگ">
        <SelectField
          label="جنس مصالح"
          value={object.material}
          onCommit={(value) => patch("material", { material: value as MaterialPresetId })}
          options={MATERIAL_PRESET_IDS.map((id) => ({ value: id, label: MATERIAL_LABELS[id] }))}
        />
        <ColorField label="رنگ" value={object.color} onCommit={(value) => patch("color", { color: value })} />
      </Section>

      <KindParams object={object} patchParams={patchParams} patch={patch} />

      <Section title="وضعیت">
        <Toggle
          label="نمایش در صحنه"
          checked={object.visible}
          onCommit={(value) => patch("visible", { visible: value })}
        />
        <Toggle
          label="قفل شیء"
          checked={object.locked}
          onCommit={(value) => patch("locked", { locked: value })}
        />
      </Section>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          icon={<Copy className="h-3.5 w-3.5" />}
          onClick={() => duplicateObjects([object.id])}
          disabled={object.locked}
        >
          کپی
        </Button>
        {object.groupId && (
          <Button variant="outline" icon={<Ungroup className="h-3.5 w-3.5" />} onClick={() => ungroupObjects([object.id])}>
            جداسازی از گروه
          </Button>
        )}
        <Button
          variant="danger"
          icon={<Trash className="h-3.5 w-3.5" />}
          onClick={() => removeObjects([object.id])}
          disabled={object.locked}
        >
          حذف
        </Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-[#2b3540] bg-[#12161b]/50 p-3">
      <h3 className="text-xs font-bold text-slate-300">{title}</h3>
      {children}
    </section>
  );
}

function Metrics({ object }: { object: SceneObject }) {
  const project = useEditorStore((state) => state.project);
  if (!project) return null;

  const points = object.params.points;
  const boundaryDistance = distanceToPlotBoundary(object.position, project.plot);
  const footprint = getObjectFootprint(object);

  return (
    <div className="mt-1 space-y-1 rounded-lg bg-[#1f262e]/70 px-2.5 py-2 text-[11px] text-slate-400">
      {points && points.length >= 2 && (
        <div className="flex justify-between">
          <span>طول کل</span>
          <span className="text-amber-200">{formatNumber(polylineLength(points) * object.scale.x)} م</span>
        </div>
      )}
      <div className="flex justify-between">
        <span>سطح اشغال</span>
        <span className="text-amber-200">{formatSquareMeters(footprint)}</span>
      </div>
      <div className="flex justify-between">
        <span>فاصله از مرز زمین</span>
        <span className="text-amber-200">{formatNumber(boundaryDistance)} م</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Kind-specific params                                                */
/* ------------------------------------------------------------------ */

interface KindParamsProps {
  object: SceneObject;
  patchParams: (field: string, value: Partial<ObjectParams>) => void;
  patch: (field: string, value: Partial<SceneObject>) => void;
}

/** Editable polyline for walls and water channels (edit existing segments). */
function PointsEditor({
  object,
  patchParams,
  patch,
}: {
  object: SceneObject;
  patchParams: (field: string, value: Partial<ObjectParams>) => void;
  patch: (field: string, value: Partial<SceneObject>) => void;
}) {
  const points = object.params.points ?? [];

  /** Commits the points and keeps the stored path length in sync. */
  const commitPoints = (nextPoints: Vec3[], key: string) => {
    patchParams(key, { points: nextPoints });
    patch(`${key}-length`, {
      dimensions: {
        ...object.dimensions,
        length: clampDimension(object.kind, "length", Math.max(0.5, polylineLength(nextPoints))),
      },
    });
  };

  const setPoint = (index: number, key: "x" | "z", value: number) =>
    commitPoints(
      points.map((point, i) => (i === index ? { ...point, [key]: value } : point)),
      `point-${index}-${key}`,
    );

  const addPoint = () => {
    const last = points[points.length - 1];
    commitPoints([...points, { x: (last?.x ?? 0) + 2, y: 0, z: last?.z ?? 0 }], "points-add");
  };

  const removePoint = (index: number) => {
    if (points.length <= 2) return;
    commitPoints(points.filter((_, i) => i !== index), "points-remove");
  };

  return (
    <Section title={`نقاط مسیر (${points.length} نقطه)`}>
      {points.map((point, index) => (
        <div key={index} className="flex items-end gap-2">
          <div className="flex-1">
            <NumberField
              label={`X نقطه ${index + 1}`}
              suffix="متر"
              step={0.1}
              value={point.x}
              onCommit={(value) => setPoint(index, "x", value)}
            />
          </div>
          <div className="flex-1">
            <NumberField
              label={`Z نقطه ${index + 1}`}
              suffix="متر"
              step={0.1}
              value={point.z}
              onCommit={(value) => setPoint(index, "z", value)}
            />
          </div>
          <button
            type="button"
            className="mb-1.5 rounded-lg border border-[#33404c] p-2 text-slate-400 transition-colors hover:bg-[#27313b] hover:text-red-300 disabled:opacity-30"
            onClick={() => removePoint(index)}
            disabled={points.length <= 2}
            aria-label="حذف نقطه"
          >
            <Trash className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <Button variant="outline" className="mt-1 text-xs" onClick={addPoint}>
        افزودن نقطه به مسیر
      </Button>
    </Section>
  );
}

/** Continues drawing an existing wall / water channel from its last endpoint. */
function ExtendDrawingButton({ objectId, tool }: { objectId: string; tool: "wall" | "channel" }) {
  return (
    <Button
      variant="outline"
      className="mt-1 text-xs"
      icon={<CornerDownLeft className="h-3.5 w-3.5" />}
      onClick={() => useEditorStore.getState().startExtendDrawing(objectId)}
    >
      {tool === "wall" ? "ادامه دیوارکشی از انتها" : "ادامه آبراه‌کشی از انتها"}
    </Button>
  );
}

function KindParams({ object, patchParams, patch }: KindParamsProps) {
  const kind = object.kind;

  if (kind === "building") {
    return (
      <Section title="پارامترهای ساختمان">
        <NumberField
          label="تعداد طبقات"
          step={1}
          value={object.params.floors ?? 1}
          onCommit={(value) => patchParams("floors", { floors: Math.round(clampParam(value, PARAM_LIMITS.floors)) })}
        />
        <SelectField
          label="سبک نما"
          value={object.params.buildingStyle ?? "classic"}
          onCommit={(value) => patchParams("buildingStyle", { buildingStyle: value as ObjectParams["buildingStyle"] })}
          options={[
            { value: "classic", label: "کلاسیک" },
            { value: "modern", label: "مدرن" },
            { value: "glass", label: "شیشه‌ای" },
            { value: "traditional", label: "سنتی" },
          ]}
        />
        <SelectField
          label="نوع سقف"
          value={object.params.roofStyle ?? "flat"}
          onCommit={(value) => patchParams("roofStyle", { roofStyle: value as ObjectParams["roofStyle"] })}
          options={[
            { value: "flat", label: "تخت (با جانپناه)" },
            { value: "pitched", label: "شیروانی" },
            { value: "dome", label: "گنبدی" },
          ]}
        />
        <Toggle
          label="پنجره‌ها"
          checked={object.params.hasWindows ?? true}
          onCommit={(value) => patchParams("hasWindows", { hasWindows: value })}
        />
      </Section>
    );
  }

  if (kind === "wall" || kind === "gate") {
    return (
      <Section title="پارامترهای دیوار">
        <NumberField
          label="ضخامت"
          suffix="متر"
          step={0.05}
          value={object.params.thickness ?? object.dimensions.width}
          onCommit={(value) => {
            const thickness = clampParam(value, PARAM_LIMITS.thickness);
            patchParams("thickness", { thickness });
            patch("wall-width", { dimensions: { ...object.dimensions, width: clampDimension(object.kind, "width", thickness) } });
          }}
        />
        <Toggle
          label="درب ورودی"
          checked={object.params.hasGate ?? false}
          onCommit={(value) => patchParams("hasGate", { hasGate: value })}
        />
        {object.params.hasGate && (
          <NumberField
            label="عرض درب"
            suffix="متر"
            step={0.1}
            value={object.params.gateWidth ?? 3}
            onCommit={(value) => patchParams("gateWidth", { gateWidth: clampParam(value, PARAM_LIMITS.gateWidth) })}
          />
        )}
        <SelectField
          label="نوع دیوار"
          value={object.params.style ?? "solid"}
          onCommit={(value) => patchParams("style", { style: value })}
          options={[
            { value: "solid", label: "دیوار توپر" },
            { value: "woodFence", label: "حصار چوبی" },
            { value: "metalFence", label: "حصار فلزی" },
          ]}
        />
        {kind === "wall" && (
          <>
            <PointsEditor object={object} patchParams={patchParams} patch={patch} />
            <ExtendDrawingButton objectId={object.id} tool="wall" />
          </>
        )}
      </Section>
    );
  }

  if (kind === "waterChannel") {
    return (
      <Section title="پارامترهای آبراه">
        <NumberField
          label="عرض آبراه"
          suffix="متر"
          step={0.1}
          value={object.dimensions.width}
          onCommit={(value) =>
            patch("channel-width", {
              dimensions: { ...object.dimensions, width: clampDimension(object.kind, "width", value) },
              params: { ...object.params, width: clampParam(value, PARAM_LIMITS.channelWidth) },
            })
          }
        />
        <NumberField
          label="عمق آبراه"
          suffix="متر"
          step={0.05}
          value={object.params.depth ?? 0.35}
          onCommit={(value) => patchParams("depth", { depth: clampParam(value, PARAM_LIMITS.depth) })}
        />
        <NumberField
          label="ضخامت جداره"
          suffix="متر"
          step={0.05}
          value={object.params.thickness ?? 0.25}
          onCommit={(value) => patchParams("thickness", { thickness: clampParam(value, PARAM_LIMITS.thickness) })}
        />
        <NumberField
          label="سرعت جریان"
          step={0.1}
          value={object.params.flowSpeed ?? 1}
          onCommit={(value) => patchParams("flowSpeed", { flowSpeed: clampParam(value, PARAM_LIMITS.flowSpeed) })}
        />
        <Toggle
          label="بازتاب آب"
          checked={object.params.reflective ?? true}
          onCommit={(value) => patchParams("reflective", { reflective: value })}
        />
        <PointsEditor object={object} patchParams={patchParams} patch={patch} />
        <ExtendDrawingButton objectId={object.id} tool="channel" />
      </Section>
    );
  }

  if (kind === "pool" || kind === "pond" || kind === "reflectingPool" || kind === "fountain" || kind === "waterfall") {
    return (
      <Section title="پارامترهای آب‌نما">
        <NumberField
          label="عمق"
          suffix="متر"
          step={0.05}
          value={object.params.depth ?? 0.4}
          onCommit={(value) => patchParams("depth", { depth: clampParam(value, PARAM_LIMITS.depth) })}
        />
        <NumberField
          label="سرعت جریان"
          step={0.1}
          value={object.params.flowSpeed ?? 1}
          onCommit={(value) => patchParams("flowSpeed", { flowSpeed: clampParam(value, PARAM_LIMITS.flowSpeed) })}
        />
        <Toggle
          label="بازتاب آب"
          checked={object.params.reflective ?? true}
          onCommit={(value) => patchParams("reflective", { reflective: value })}
        />
      </Section>
    );
  }

  if (kind === "tree" || kind === "bush" || kind === "flower" || kind === "grass") {
    return (
      <Section title="پارامترهای پوشش گیاهی">
        <NumberField
          label="تنوع (ویرایش)"
          step={1}
          value={object.params.variant ?? 0}
          onCommit={(value) => patchParams("variant", { variant: Math.min(32, Math.max(0, Math.round(value))) })}
        />
        <Toggle
          label="چرخش تصادفی"
          checked={object.params.randomRotation ?? false}
          onCommit={(value) => patchParams("randomRotation", { randomRotation: value })}
        />
        <Toggle
          label="مقیاس تصادفی"
          checked={object.params.randomScale ?? false}
          onCommit={(value) => patchParams("randomScale", { randomScale: value })}
        />
        {kind === "flower" && (
          <NumberField
            label="تعداد گل‌ها"
            step={1}
            value={object.params.density ?? 7}
            onCommit={(value) => patchParams("density", { density: clampParam(value, PARAM_LIMITS.density) })}
          />
        )}
      </Section>
    );
  }

  if (kind === "light") {
    return (
      <Section title="پارامترهای روشنایی">
        <Toggle label="روشن" checked={object.params.lit ?? true} onCommit={(value) => patchParams("lit", { lit: value })} />
        <Toggle
          label="تابش نور واقعی"
          checked={object.params.castLight ?? true}
          onCommit={(value) => patchParams("castLight", { castLight: value })}
        />
        <NumberField
          label="شدت نور"
          step={0.1}
          value={object.params.intensity ?? 2}
          onCommit={(value) => patchParams("intensity", { intensity: clampParam(value, PARAM_LIMITS.intensity) })}
        />
      </Section>
    );
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Multi selection + plot panel                                        */
/* ------------------------------------------------------------------ */

function MultiSelectionPanel({ objects }: { objects: SceneObject[] }) {
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const removeObjects = useEditorStore((state) => state.removeObjects);
  const duplicateObjects = useEditorStore((state) => state.duplicateObjects);
  const groupObjects = useEditorStore((state) => state.groupObjects);
  const ungroupObjects = useEditorStore((state) => state.ungroupObjects);

  const [first, second] = objects;
  const pairDistance =
    first && second
      ? Math.hypot(
          first.position.x - second.position.x,
          first.position.y - second.position.y,
          first.position.z - second.position.z,
        )
      : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-[#4fa3ff]/30 bg-[#2f86e0]/10 px-4 py-3 text-sm text-[#9fd0ff]">
        {objects.length} شیء انتخاب شده است
      </div>
      {pairDistance !== null && (
        <div className="rounded-xl border border-[#2b3540] bg-[#12161b]/50 px-4 py-3 text-xs text-slate-300">
          <div className="flex justify-between">
            <span>
              فاصله «{first.name}» تا «{second.name}»
            </span>
            <span className="font-semibold text-amber-200">{formatNumber(pairDistance)} م</span>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Button variant="outline" icon={<Group className="h-3.5 w-3.5" />} onClick={() => groupObjects(selectedIds)}>
          گروه‌بندی
        </Button>
        <Button variant="outline" icon={<Ungroup className="h-3.5 w-3.5" />} onClick={() => ungroupObjects(selectedIds)}>
          جداسازی گروه
        </Button>
        <Button variant="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => duplicateObjects(selectedIds)}>
          کپی همه
        </Button>
        <Button variant="danger" icon={<Trash className="h-3.5 w-3.5" />} onClick={() => removeObjects(selectedIds)}>
          حذف همه
        </Button>
      </div>
    </div>
  );
}

function PlotPanel() {
  const project = useEditorStore((state) => state.project);
  const setPlot = useEditorStore((state) => state.setPlot);
  const setSettings = useEditorStore((state) => state.setSettings);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);

  if (!project) return null;
  const { plot, settings, objects } = project;
  const usage = computeLandUsage(plot, objects);
  const bounds = getPlotBounds(plot);

  return (
    <div className="flex flex-col gap-4">
      <Section title="اطلاعات زمین">
        <div className="space-y-1 text-[11px] text-slate-400">
          <InfoRow label="مساحت زمین" value={formatSquareMeters(usage.plotArea)} />
          <InfoRow label="مساحت اشغال‌شده" value={formatSquareMeters(usage.occupiedArea)} />
          <InfoRow label="مساحت باقی‌مانده" value={formatSquareMeters(usage.remainingArea)} />
          <InfoRow label="تعداد اشیاء" value={String(usage.objectCount)} />
          <InfoRow label="ابعاد مستطیل محاط" value={`${formatNumber(bounds.maxX - bounds.minX)} × ${formatNumber(bounds.maxZ - bounds.minZ)} م`} />
        </div>
      </Section>

      <Section title="ویرایش زمین">
        <NumberField
          label="عرض زمین"
          suffix="متر"
          step={1}
          value={plot.width}
          onCommit={(value) => setPlot({ width: clampParam(value, { min: 5, max: 500 }) }, { coalesceKey: "plot-width" })}
        />
        <NumberField
          label="طول زمین"
          suffix="متر"
          step={1}
          value={plot.length}
          onCommit={(value) => setPlot({ length: clampParam(value, { min: 5, max: 500 }) }, { coalesceKey: "plot-length" })}
        />
        <NumberField
          label="ارتفاع زمین"
          suffix="متر"
          step={0.1}
          value={plot.elevation}
          onCommit={(value) => setPlot({ elevation: clampParam(value, { min: -20, max: 20 }) }, { coalesceKey: "plot-elevation" })}
        />
        <SelectField
          label="جنس زمین"
          value={plot.groundMaterial}
          onCommit={(value) => setPlot({ groundMaterial: value as typeof plot.groundMaterial })}
          options={[
            { value: "grass", label: "چمن طبیعی" },
            { value: "dryGrass", label: "چمن خشک" },
            { value: "soil", label: "خاک" },
            { value: "sand", label: "شن و ماسه" },
            { value: "stone", label: "سنگ" },
            { value: "concrete", label: "بتن" },
          ]}
        />
        <Toggle
          label="نمایش مرزهای زمین"
          checked={plot.showBoundaries}
          onCommit={(value) => setPlot({ showBoundaries: value })}
        />
      </Section>

      <Section title="تنظیمات صحنه">
        <SelectField
          label="کیفیت رندر"
          value={settings.quality}
          onCommit={(value) => setSettings({ quality: value as typeof settings.quality })}
          options={[
            { value: "performance", label: "کارایی بالا" },
            { value: "balanced", label: "متعادل" },
            { value: "high", label: "کیفیت بالا" },
          ]}
        />
        <Toggle label="سایه‌ها" checked={settings.shadows} onCommit={(value) => setSettings({ shadows: value })} />
        <Toggle label="شبکه متریک" checked={settings.showGrid} onCommit={(value) => setSettings({ showGrid: value })} />
        <Toggle label="چسبیدن به شبکه" checked={settings.snapToGrid} onCommit={(value) => setSettings({ snapToGrid: value })} />
        <Toggle label="چسبیدن به زاویه" checked={settings.snapToAngle} onCommit={(value) => setSettings({ snapToAngle: value })} />
        <Toggle
          label="چسبیدن به نقاط انتهایی"
          checked={settings.snapToPoints}
          onCommit={(value) => setSettings({ snapToPoints: value })}
        />
        <Toggle
          label="نمایش اندازه‌گیری‌ها"
          checked={settings.showMeasurements}
          onCommit={(value) => setSettings({ showMeasurements: value })}
        />
        <Toggle
          label="محدودسازی به زمین"
          checked={settings.constrainToPlot}
          onCommit={(value) => setSettings({ constrainToPlot: value })}
        />
        <Toggle label="چرخش خودکار دوربین" checked={settings.autoRotate} onCommit={(value) => setSettings({ autoRotate: value })} />
        <NumberField
          label="اندازه شبکه"
          suffix="متر"
          step={0.1}
          value={settings.gridSize}
          onCommit={(value) => setSettings({ gridSize: clampParam(value, PARAM_LIMITS.gridSize) })}
        />
        <NumberField
          label="ارتفاع خورشید"
          suffix="درجه"
          step={1}
          value={settings.sunElevation}
          onCommit={(value) => setSettings({ sunElevation: Math.min(85, Math.max(5, value)) })}
        />
        <NumberField
          label="سمت خورشید"
          suffix="درجه"
          step={5}
          value={settings.sunAzimuth}
          onCommit={(value) => setSettings({ sunAzimuth: value % 360 })}
        />
        <NumberField
          label="شدت نور محیط"
          step={0.05}
          value={settings.ambientIntensity}
          onCommit={(value) => setSettings({ ambientIntensity: Math.min(3, Math.max(0, value)) })}
        />
      </Section>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" icon={<Ruler className="h-3.5 w-3.5" />} disabled={!canUndo} onClick={undo}>
          بازگردانی
        </Button>
        <Button variant="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} disabled={!canRedo} onClick={redo}>
          انجام دوباره
        </Button>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <span className="font-semibold text-slate-200">{value}</span>
    </div>
  );
}
