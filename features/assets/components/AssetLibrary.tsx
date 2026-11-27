"use client";

import { useMemo, useState } from "react";
import { Layers, Plus, Sparkles, Fence } from "lucide-react";
import type { AssetCategory, AssetDefinition } from "@/types";
import { ASSET_CATEGORIES } from "@/types";
import { CATEGORY_LABELS, searchAssets } from "@/features/assets/catalog/assets";
import { generateBoundaryWall, generateChaharBagh } from "@/features/assets/catalog/generators";
import { AssetThumbnail } from "@/features/assets/components/AssetThumbnail";
import { Button, SearchInput } from "@/components/ui/controls";
import { createObjectFromAsset } from "@/lib/utils/factory";
import { useEditorStore } from "@/features/editor/stores/editorStore";
import { formatNumber } from "@/lib/utils/math";

const ALL_CATEGORY = "all" as const;

/** Searchable, categorized asset library with drag-and-drop support. */
export function AssetLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AssetCategory | typeof ALL_CATEGORY>(ALL_CATEGORY);

  const assets = useMemo(() => {
    const found = searchAssets(query);
    return category === ALL_CATEGORY ? found : found.filter((asset) => asset.category === category);
  }, [query, category]);

  const applyTemplate = (kind: "chaharBagh" | "boundary") => {
    const state = useEditorStore.getState();
    const project = state.project;
    if (!project) return;
    const objects = kind === "chaharBagh" ? generateChaharBagh(project.plot) : generateBoundaryWall(project.plot);
    if (objects.length > 0) {
      state.addObjects(objects);
      state.setStatus(kind === "chaharBagh" ? "باغ چهارباغ ساخته شد" : "دیوار مرزی ملک ساخته شد");
    }
  };

  return (
    <div className="flex h-full w-[300px] shrink-0 flex-col border-r border-[#2b3540] bg-[#181d24]">
      <div className="flex items-center gap-2 border-b border-[#2b3540] px-4 py-3">
        <Layers className="h-4.5 w-4.5 text-[#4fa3ff]" />
        <h2 className="text-sm font-bold text-slate-100">کتابخانه عناصر</h2>
      </div>

      <div className="px-3 py-3">
        <SearchInput value={query} onCommit={setQuery} placeholder="جستجوی عنصر (درخت، ویلا، آبراه…)" />
      </div>

      {/* ready-made templates */}
      <div className="flex gap-2 px-3 pb-3">
        <Button
          variant="outline"
          className="flex-1 !px-2 !py-1.5 text-[11px]"
          icon={<Sparkles className="h-3.5 w-3.5 text-[#e2b23c]" />}
          onClick={() => applyTemplate("chaharBagh")}
        >
          ساخت باغ چهارباغ
        </Button>
        <Button
          variant="outline"
          className="flex-1 !px-2 !py-1.5 text-[11px]"
          icon={<Fence className="h-3.5 w-3.5 text-[#e2b23c]" />}
          onClick={() => applyTemplate("boundary")}
        >
          دیوار مرزی ملک
        </Button>
      </div>

      {/* category chips */}
      <div className="flex flex-wrap gap-1.5 px-3 pb-3">
        <CategoryChip active={category === ALL_CATEGORY} label="همه" onClick={() => setCategory(ALL_CATEGORY)} />
        {ASSET_CATEGORIES.map((id) => (
          <CategoryChip
            key={id}
            active={category === id}
            label={CATEGORY_LABELS[id]}
            onClick={() => setCategory(id)}
          />
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {assets.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-[#2b3540] px-4 py-8 text-center text-xs text-slate-500">
            عنصری با این جستجو یافت نشد.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {assets.map((asset, index) => (
              <AssetCard key={asset.id} asset={asset} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
        active
          ? "border-[#4fa3ff]/60 bg-[#2f86e0]/20 text-[#7cc0ff]"
          : "border-[#33404c] bg-[#1f262e] text-slate-400 hover:bg-[#27313b] hover:text-slate-200"
      }`}
    >
      {label}
    </button>
  );
}

function AssetCard({ asset, index }: { asset: AssetDefinition; index: number }) {
  const addObject = useEditorStore((state) => state.addObject);

  const handleAdd = () => {
    const state = useEditorStore.getState();
    const project = state.project;
    if (!project) return;
    // place at the camera target (view center) or plot origin
    const target = project.camera.target ?? { x: 0, y: 0, z: 0 };
    const offset = (project.objects.length % 5) * 1.2;
    const object = createObjectFromAsset(asset, {
      x: target.x + offset,
      y: project.plot.elevation,
      z: target.z + offset * 0.6,
    });
    addObject(object);
  };

  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("application/villacraft-asset", asset.id);
        event.dataTransfer.setData("text/plain", asset.name);
        event.dataTransfer.effectAllowed = "copy";
      }}
      className="animate-fade-in-up group cursor-grab rounded-xl border border-[#2b3540] bg-[#1f262e] p-2.5 transition-colors hover:border-[#4fa3ff]/50 active:cursor-grabbing"
      style={{ animationDelay: `${Math.min(index * 20, 300)}ms` }}
    >
      <div className="flex gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#2b3540]">
          <AssetThumbnail asset={asset} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-100">{asset.name}</h3>
            <button
              type="button"
              onClick={handleAdd}
              title="افزودن به صحنه"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#33404c] text-slate-300 transition-colors hover:border-[#4fa3ff]/60 hover:bg-[#2f86e0]/20 hover:text-[#7cc0ff]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-0.5 text-[10px] leading-relaxed text-slate-400 line-clamp-2">{asset.description}</p>
          <p className="mt-1 text-[10px] text-slate-500">
            {formatNumber(asset.dimensions.width)} × {formatNumber(asset.dimensions.length)} ×{" "}
            {formatNumber(asset.dimensions.height)} م
          </p>
        </div>
      </div>
    </div>
  );
}
