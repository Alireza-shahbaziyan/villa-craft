"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const message = error instanceof Error ? String(error.message) : String(error ?? "خطای ناشناخته‌ای رخ داد");

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#12161b] px-6 text-center">
      <h2 className="text-xl font-bold text-red-400">خطا در اجرای برنامه</h2>
      <p className="max-w-md text-sm text-slate-400">{message}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-lg bg-[#2f86e0] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2169b3]"
      >
        تلاش دوباره
      </button>
    </div>
  );
}
