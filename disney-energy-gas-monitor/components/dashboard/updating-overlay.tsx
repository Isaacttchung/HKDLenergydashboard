"use client";

import { Loader2 } from "lucide-react";

interface UpdatingOverlayProps {
  open: boolean;
  label?: string;
}

export function UpdatingOverlay({
  open,
  label = "Updating…",
}: UpdatingOverlayProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center bg-black/40"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-10 py-8 shadow-2xl">
        <Loader2 className="h-9 w-9 animate-spin text-brand" aria-hidden />
        <p className="text-sm font-medium text-slate-800">{label}</p>
      </div>
    </div>
  );
}