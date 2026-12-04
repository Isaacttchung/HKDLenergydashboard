"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

interface StagedUploadQueuePanelProps {
  files: File[];
  disabled?: boolean;
  onRemove: (filename: string) => void;
  onClear: () => void;
  onUpload: () => void;
  uploading?: boolean;
}

export function StagedUploadQueuePanel({
  files,
  disabled,
  onRemove,
  onClear,
  onUpload,
  uploading,
}: StagedUploadQueuePanelProps) {
  if (files.length === 0) return null;

  return (
    <div className="space-y-2 rounded-lg border border-brand-border bg-white px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-700">
          {files.length} file{files.length === 1 ? "" : "s"} ready
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-slate-600"
          disabled={disabled || uploading}
          onClick={onClear}
        >
          Clear all
        </Button>
      </div>
      <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
        {files.map((file) => (
          <li
            key={file.name}
            className="flex items-start gap-2 rounded-md bg-slate-50 px-2 py-1"
          >
            <span
              className={cn(
                "min-w-0 flex-1 break-words font-mono text-[11px] leading-snug text-slate-800",
              )}
            >
              {file.name}
            </span>
            <button
              type="button"
              className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 disabled:opacity-40"
              disabled={disabled || uploading}
              aria-label={`Remove ${file.name}`}
              onClick={() => onRemove(file.name)}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        size="sm"
        className="w-full"
        disabled={disabled || uploading}
        onClick={onUpload}
      >
        {uploading ? "Uploading…" : "Upload"}
      </Button>
      <p className="text-[11px] leading-snug text-slate-500">
        Add more files from the dropbox or file picker, then upload once. Validation
        runs on Upload only.
      </p>
    </div>
  );
}