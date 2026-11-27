"use client";

import { useRef, useState } from "react";
import { Download, FolderOpen, Pencil, Plus, Trash, Upload } from "lucide-react";
import { Button, Modal } from "@/components/ui/controls";
import { formatDate } from "@/lib/utils/math";
import { formatIssues } from "@/lib/validators/project";
import { useProjectStore } from "@/features/projects/stores/projectStore";
import { useEditorStore } from "@/features/editor/stores/editorStore";

interface ProjectManagerProps {
  open: boolean;
  onClose: () => void;
  onNewProject: () => void;
}

export function ProjectManager({ open, onClose, onNewProject }: ProjectManagerProps) {
  const projects = useProjectStore((state) => state.projects);
  const storageIssues = useProjectStore((state) => state.storageIssues);
  const openProject = useProjectStore((state) => state.openProject);
  const deleteProject = useProjectStore((state) => state.deleteProject);
  const duplicateProject = useProjectStore((state) => state.duplicateProject);
  const renameProject = useProjectStore((state) => state.renameProject);
  const exportProject = useProjectStore((state) => state.exportProject);
  const importProject = useProjectStore((state) => state.importProject);
  const initProject = useEditorStore((state) => state.initProject);
  const currentId = useEditorStore((state) => state.project?.meta.id ?? null);
  const setStatus = useEditorStore((state) => state.setStatus);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busy, setBusy] = useState(false);

  const handleOpen = async (id: string) => {
    setBusy(true);
    const result = await openProject(id);
    if (result.success) {
      initProject(result.project);
      setStatus(result.repairs.length > 0 ? `پروژه با اصلاحات جزئی باز شد: ${result.repairs[0]}` : null);
      onClose();
    } else {
      setStatus(`باز کردن پروژه ناموفق بود: ${formatIssues(result.issues)}`);
    }
    setBusy(false);
  };

  const handleExport = async (id: string) => {
    const result = await openProject(id);
    if (result.success) {
      exportProject(result.project);
    } else {
      setStatus(`خروجی گرفتن ناموفق بود: ${formatIssues(result.issues)}`);
    }
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    const result = await importProject(file);
    if (result.success && result.project) {
      initProject(result.project);
      setStatus(result.repairs.length > 0 ? `${result.message} (با ${result.repairs.length} اصلاح جزئی)` : result.message);
      onClose();
    } else {
      setStatus(result.message);
    }
    setBusy(false);
  };

  return (
    <Modal open={open} onClose={onClose} title="مدیریت پروژه‌ها" wide>
      <div className="flex items-center justify-between gap-3 pb-4">
        <Button variant="primary" icon={<Plus className="h-3.5 w-3.5" />} onClick={onNewProject}>
          پروژه جدید
        </Button>
        <Button variant="outline" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => fileInputRef.current?.click()}>
          ورود از JSON
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleImport(file);
            event.target.value = "";
          }}
        />
      </div>

      {storageIssues.length > 0 && (
        <div className="mb-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-6 text-amber-200">
          <div className="mb-1 font-bold">پروژه‌هایی با مشکل در حافظه مرورگر ({storageIssues.length})</div>
          {storageIssues.slice(0, 3).map((issue) => (
            <div key={issue.id}>
              «{issue.name}»: {issue.issues[0]?.message ?? "داده نامعتبر"}
            </div>
          ))}
          <div className="mt-1 text-amber-300/80">این رکوردها حذف نشده‌اند و در حافظه باقی مانده‌اند.</div>
        </div>
      )}

      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#2b3540] px-4 py-10 text-center text-sm text-slate-500">
          پروژه‌ای ذخیره نشده است.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {projects.map((project) => (
            <div
              key={project.id}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                project.id === currentId
                  ? "border-[#4fa3ff]/50 bg-[#2f86e0]/10"
                  : "border-[#2b3540] bg-[#1f262e]"
              }`}
            >
              <div className="min-w-0 flex-1">
                {renamingId === project.id ? (
                  <input
                    autoFocus
                    className="w-full rounded-lg border border-[#4fa3ff]/60 bg-[#12161b] px-2 py-1 text-sm text-slate-100 outline-none"
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    onBlur={() => {
                      if (renameValue.trim()) void renameProject(project.id, renameValue.trim());
                      setRenamingId(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                      if (event.key === "Escape") setRenamingId(null);
                    }}
                  />
                ) : (
                  <div className="truncate text-sm font-semibold text-slate-100">{project.name}</div>
                )}
                <div className="text-xs text-slate-500">
                  آخرین ویرایش: {formatDate(project.updatedAt)}
                  {project.id === currentId && " • باز"}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button variant="outline" className="!px-2.5 !py-1 text-xs" disabled={busy} onClick={() => void handleOpen(project.id)}>
                  <FolderOpen className="h-3.5 w-3.5" />
                  باز کردن
                </Button>
                <Button
                  variant="outline"
                  className="!px-2.5 !py-1 text-xs"
                  onClick={() => {
                    setRenamingId(project.id);
                    setRenameValue(project.name);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  className="!px-2.5 !py-1 text-xs"
                  disabled={busy}
                  onClick={() => void duplicateProject(project.id)}
                >
                  کپی
                </Button>
                <Button
                  variant="outline"
                  className="!px-2.5 !py-1 text-xs"
                  onClick={() => void handleExport(project.id)}
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="danger"
                  className="!px-2.5 !py-1 text-xs"
                  disabled={busy}
                  onClick={() => void deleteProject(project.id)}
                >
                  <Trash className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
