"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";

interface SuccessToastProps {
  message: string;
  onDismiss: () => void;
  durationMs?: number;
}

export function SuccessToast({
  message,
  onDismiss,
  durationMs = 6000,
}: SuccessToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDismiss]);

  return (
    <div
      role="status"
      className={cn(
        "fixed bottom-6 left-1/2 z-[70] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2",
        "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-medium text-emerald-900 shadow-lg",
      )}
    >
      {message}
    </div>
  );
}