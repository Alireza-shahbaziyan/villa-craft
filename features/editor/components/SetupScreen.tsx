"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch, Controller, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Boxes, FolderOpen, Plus, Ruler, Trash, Trees } from "lucide-react";
import type { ProjectData } from "@/types";
import { GROUND_MATERIAL_IDS } from "@/types";
import { Button, NumberField, SelectField, TextField } from "@/components/ui/controls";
import { createProjectData, type ProjectSetupInput } from "@/lib/utils/project";
import { formatIssues } from "@/lib/validators/project";
import { formatDate, formatSquareMeters } from "@/lib/utils/math";
import { useProjectStore } from "@/features/projects/stores/projectStore";
import { useEditorStore } from "@/features/editor/stores/editorStore";

const setupSchema = z
  .object({
    name: z.string().min(1, "نام پروژه الزامی است").max(120, "نام پروژه بسیار طولانی است"),
    width: z.number().min(5, "عرض زمین حداقل ۵ متر").max(500, "عرض زمین حداکثر ۵۰۰ متر"),
    length: z.number().min(5, "طول زمین حداقل ۵ متر").max(500, "طول زمین حداکثر ۵۰۰ متر"),
    shape: z.enum(["rectangle", "polygon"]),
    points: z.array(z.object({ x: z.number(), z: z.number() })),
    groundMaterial: z.enum(GROUND_MATERIAL_IDS),
    elevation: z.number().min(-20).max(20),
  })
  .superRefine((value, ctx) => {
    if (value.shape === "polygon" && value.points.length < 3) {
      ctx.addIssue({
        code: "custom",
        message: "زمین چندضلعی به حداقل ۳ نقطه نیاز دارد",
        path: ["points"],
      });
    }
  });

type SetupFormValues = z.infer<typeof setupSchema>;

const GROUND_LABELS: Record<string, string> = {
  grass: "چمن طبیعی",
  dryGrass: "چمن خشک",
  soil: "خاک",
  sand: "شن و ماسه",
  stone: "سنگ",
  concrete: "بتن",
};

const SIZE_PRESETS: Array<{ label: string; width: number; length: number }> = [
  { label: "۲۰ × ۳۰ م", width: 20, length: 30 },
  { label: "۳۰ × ۵۰ م", width: 30, length: 50 },
  { label: "۴۰ × ۶۰ م", width: 40, length: 60 },
  { label: "۱۵ × ۲۵ م", width: 15, length: 25 },
];

export function SetupScreen() {
  const saveProject = useProjectStore((state) => state.saveProject);
  const openProject = useProjectStore((state) => state.openProject);
  const projects = useProjectStore((state) => state.projects);
  const refresh = useProjectStore((state) => state.refresh);
  const initProject = useEditorStore((state) => state.initProject);
  const setStatus = useEditorStore((state) => state.setStatus);
  const storageIssues = useProjectStore((state) => state.storageIssues);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const {
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<SetupFormValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      name: "پروژه ویلای من",
      width: 30,
      length: 50,
      shape: "rectangle",
      points: [
        { x: -15, z: -25 },
        { x: 15, z: -25 },
        { x: 15, z: 25 },
        { x: -15, z: 25 },
      ],
      groundMaterial: "grass",
      elevation: 0,
    },
    mode: "onChange",
  });

  const width = useWatch({ control, name: "width" });
  const length = useWatch({ control, name: "length" });
  const shape = useWatch({ control, name: "shape" });
  const points = useWatch({ control, name: "points" });
  const groundMaterial = useWatch({ control, name: "groundMaterial" });
  const elevation = useWatch({ control, name: "elevation" });
  const area = shape === "polygon" ? polygonShoelace(points) : width * length;

  const addPoint = () => setValue("points", [...points, { x: 0, z: 0 }]);
  const removePoint = (index: number) =>
    setValue(
      "points",
      points.filter((_, i) => i !== index),
    );
  const setPointCoord = (index: number, key: "x" | "z", value: number) =>
    setValue(
      "points",
      points.map((point, i) => (i === index ? { ...point, [key]: value } : point)),
    );

  const onSubmit: SubmitHandler<SetupFormValues> = async (values) => {
    const input: ProjectSetupInput = { ...values };
    const project = createProjectData(input);
    const result = await saveProject(project);
    if (result.success) {
      initProject(project);
    } else {
      setStatus(`ایجاد پروژه ناموفق بود: ${formatIssues(result.issues)}`);
    }
  };

  const handleOpen = async (id: string) => {
    setLoadingId(id);
    const result = await openProject(id);
    if (result.success) {
      if (result.repairs.length > 0) {
        setStatus(`پروژه با اصلاحات جزئی باز شد: ${result.repairs[0]}`);
      }
      initProject(result.project);
    } else {
      setStatus(`باز کردن پروژه ناموفق بود: ${formatIssues(result.issues)}`);
    }
    setLoadingId(null);
  };

  return (
    <div className="flex h-full w-full overflow-y-auto bg-[radial-gradient(1200px_600px_at_70%_-10%,#1d2833_0%,#12161b_60%)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
        {/* header */}
        <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2f86e0]/20 text-[#7cc0ff]">
            <Trees className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">VillaCraft</h1>
            <p className="text-sm text-slate-400">استودیوی طراحی سه‌بعدی ویلا، محوطه و باغ ایرانی — با مقیاس واقعی متر</p>
          </div>
        </motion.header>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* setup form */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="rounded-2xl border border-[#2b3540] bg-[#181d24]/90 p-6"
          >
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-100">
              <Ruler className="h-5 w-5 text-[#4fa3ff]" />
              تعریف زمین پروژه
            </h2>

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <TextField label="نام پروژه" value={field.value} onCommit={field.onChange} />
                )}
              />
              {errors.name && <p className="text-xs text-red-400">{errors.name.message}</p>}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <NumberField
                    label="عرض زمین"
                    suffix="متر"
                    step={1}
                    value={width}
                    onCommit={(value) => setValue("width", value, { shouldValidate: true })}
                  />
                  {errors.width && <p className="text-xs text-red-400">{errors.width.message}</p>}
                </div>
                <div>
                  <NumberField
                    label="طول زمین"
                    suffix="متر"
                    step={1}
                    value={length}
                    onCommit={(value) => setValue("length", value, { shouldValidate: true })}
                  />
                  {errors.length && <p className="text-xs text-red-400">{errors.length.message}</p>}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {SIZE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setValue("width", preset.width, { shouldValidate: true });
                      setValue("length", preset.length, { shouldValidate: true });
                      setValue("points", [
                        { x: -preset.width / 2, z: -preset.length / 2 },
                        { x: preset.width / 2, z: -preset.length / 2 },
                        { x: preset.width / 2, z: preset.length / 2 },
                        { x: -preset.width / 2, z: preset.length / 2 },
                      ]);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                      width === preset.width && length === preset.length
                        ? "border-[#4fa3ff]/60 bg-[#2f86e0]/20 text-[#7cc0ff]"
                        : "border-[#33404c] bg-[#1f262e] text-slate-300 hover:bg-[#27313b]"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label="شکل زمین"
                  value={shape}
                  onCommit={(value) => setValue("shape", value === "polygon" ? "polygon" : "rectangle")}
                  options={[
                    { value: "rectangle", label: "مستطیلی" },
                    { value: "polygon", label: "چندضلعی سفارشی" },
                  ]}
                />
                <SelectField
                  label="جنس زمین"
                  value={groundMaterial}
                  onCommit={(value) =>
                    setValue("groundMaterial", value as SetupFormValues["groundMaterial"], { shouldValidate: true })
                  }
                  options={GROUND_MATERIAL_IDS.map((id) => ({ value: id, label: GROUND_LABELS[id] ?? id }))}
                />
              </div>

              <NumberField
                label="ارتفاع زمین از سطح مرجع"
                suffix="متر"
                step={0.1}
                value={elevation}
                onCommit={(value) => setValue("elevation", value, { shouldValidate: true })}
              />

              {shape === "polygon" && (
                <div className="rounded-xl border border-[#2b3540] bg-[#12161b]/60 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-200">نقاط چندضلعی (حداقل ۳ نقطه)</h3>
                    <Button
                      variant="outline"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={addPoint}
                    >
                      افزودن نقطه
                    </Button>
                  </div>
                  <div className="flex flex-col gap-2">
                    {points.map((_, index) => (
                      <div key={index} className="flex items-end gap-2">
                        <div className="flex-1">
                          <NumberField
                            label={`X نقطه ${index + 1}`}
                            suffix="متر"
                            step={0.5}
                            value={points[index]?.x ?? 0}
                            onCommit={(value) => setPointCoord(index, "x", value)}
                          />
                        </div>
                        <div className="flex-1">
                          <NumberField
                            label={`Z نقطه ${index + 1}`}
                            suffix="متر"
                            step={0.5}
                            value={points[index]?.z ?? 0}
                            onCommit={(value) => setPointCoord(index, "z", value)}
                          />
                        </div>
                        <button
                          type="button"
                          className="mb-1.5 rounded-lg border border-[#33404c] p-2 text-slate-400 transition-colors hover:bg-[#27313b] hover:text-red-300"
                          onClick={() => removePoint(index)}
                          aria-label="حذف نقطه"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {shape === "polygon" && points.length < 3 && (
                    <p className="mt-2 text-xs text-red-400">چندضلعی به حداقل ۳ نقطه نیاز دارد</p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-[#2b3540] bg-[#12161b]/60 px-4 py-3">
                <div className="text-sm text-slate-400">
                  مساحت تقریبی زمین:
                  <span className="mr-2 font-bold text-[#e2b23c]">{formatSquareMeters(area)}</span>
                </div>
                <Button type="submit" variant="primary" icon={<Boxes className="h-4 w-4" />}>
                  ورود به ویرایشگر
                </Button>
              </div>
            </form>
          </motion.section>

          {/* recent projects */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="rounded-2xl border border-[#2b3540] bg-[#181d24]/90 p-6"
          >
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-100">
              <FolderOpen className="h-5 w-5 text-[#e2b23c]" />
              پروژه‌های ذخیره‌شده
            </h2>
            {projects.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#2b3540] px-4 py-8 text-center text-sm text-slate-500">
                هنوز پروژه‌ای ذخیره نشده است. اولین پروژه خود را بسازید.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {projects.slice(0, 8).map((project) => (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    loading={loadingId === project.id}
                    onOpen={() => void handleOpen(project.id)}
                  />
                ))}
              </div>
            )}
            {storageIssues.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-6 text-amber-200">
                <div className="mb-1 font-bold">پروژه‌هایی با مشکل در حافظه مرورگر ({storageIssues.length})</div>
                {storageIssues.slice(0, 3).map((issue) => (
                  <div key={issue.id}>
                    «{issue.name}»: {issue.issues[0]?.message ?? "داده نامعتبر"}
                  </div>
                ))}
                <div className="mt-1 text-amber-300/80">این رکوردها حذف نشده‌اند و در حافظه باقی مانده‌اند.</div>
              </div>
            )}
          </motion.section>
        </div>
      </div>
    </div>
  );
}

function ProjectRow({
  project,
  loading,
  onOpen,
}: {
  project: ProjectData["meta"];
  loading: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={loading}
      className="flex items-center justify-between rounded-xl border border-[#2b3540] bg-[#1f262e] px-4 py-3 text-right transition-colors hover:border-[#4fa3ff]/50 hover:bg-[#27313b] disabled:opacity-50"
    >
      <div>
        <div className="text-sm font-semibold text-slate-100">{project.name}</div>
        <div className="text-xs text-slate-500">{formatDate(project.updatedAt)}</div>
      </div>
      <span className="text-xs font-medium text-[#7cc0ff]">{loading ? "در حال باز شدن…" : "ادامه"}</span>
    </button>
  );
}

function polygonShoelace(points: Array<{ x: number; z: number }>): number {
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    area += current.x * next.z - next.x * current.z;
  }
  return Math.abs(area) / 2;
}
