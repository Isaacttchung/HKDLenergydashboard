import type { RawCsvWarning, RawCsvWarningCode } from "@/lib/raw-csv-validation";

/** One-line prefix per warning type (no multi-sentence blocks in the dialog). */
export const WARNING_ONE_LINER: Record<RawCsvWarningCode, string> = {
  CUMULATIVE_DECREASE: "Cumulative kWh decreased",
  NEGATIVE_DELTA: "Negative daily total",
  LOW_DATA_COUNT: "Data loss detected",
};

export const CODE_ORDER: RawCsvWarningCode[] = [
  "CUMULATIVE_DECREASE",
  "NEGATIVE_DELTA",
  "LOW_DATA_COUNT",
];

const CODE_RANK = new Map(
  CODE_ORDER.map((code, index) => [code, index] as const),
);

function shortenColumnHeader(header: string, maxLen = 52): string {
  const trimmed = header.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1)}…`;
}

function lowCountSuffix(detail?: string): string {
  if (!detail) return "";
  const m = detail.match(/dataCount=(\d+)/);
  if (!m) return "";
  return ` (${m[1]} pts)`;
}

export type WarningLineEmphasis = "default" | "danger";

/** Label + meter/column tail for styled dialog rows. */
export function formatWarningLineParts(w: RawCsvWarning): {
  reason: string;
  tail: string;
  emphasis: WarningLineEmphasis;
} {
  const reason = WARNING_ONE_LINER[w.code];
  const col = shortenColumnHeader(w.column);
  const suffix = w.code === "LOW_DATA_COUNT" ? lowCountSuffix(w.detail) : "";
  return {
    reason: `${reason}:`,
    tail: ` ${w.file} — ${col}${suffix}`,
    emphasis: w.code === "CUMULATIVE_DECREASE" ? "default" : "danger",
  };
}

/** Single-line warning for dialogs (file + column + short reason). */
export function formatWarningLine(w: RawCsvWarning): string {
  const { reason, tail } = formatWarningLineParts(w);
  return `${reason}${tail}`;
}

/** Drop exact duplicates; collapse rows that render identically (truncated column names). */
export function uniqueWarningsForDisplay(
  warnings: RawCsvWarning[],
): RawCsvWarning[] {
  const sorted = sortWarningsForDisplay(warnings);
  const seenColumn = new Set<string>();
  const seenLine = new Set<string>();
  const out: RawCsvWarning[] = [];
  for (const w of sorted) {
    const columnKey = `${w.code}|${w.file}|${w.column}`;
    if (seenColumn.has(columnKey)) continue;
    seenColumn.add(columnKey);
    const line = formatWarningLine(w);
    if (seenLine.has(line)) continue;
    seenLine.add(line);
    out.push(w);
  }
  return out;
}

export function sortWarningsForDisplay(
  warnings: RawCsvWarning[],
): RawCsvWarning[] {
  return [...warnings].sort((a, b) => {
    const ra = CODE_RANK.get(a.code) ?? 99;
    const rb = CODE_RANK.get(b.code) ?? 99;
    if (ra !== rb) return ra - rb;
    const fc = a.file.localeCompare(b.file);
    if (fc !== 0) return fc;
    return a.column.localeCompare(b.column);
  });
}

/** @deprecated Grouped sections removed for #10; kept for tests that import grouping. */
export function groupWarningsByCode(
  warnings: RawCsvWarning[],
): Map<RawCsvWarningCode, RawCsvWarning[]> {
  const map = new Map<RawCsvWarningCode, RawCsvWarning[]>();
  for (const w of warnings) {
    const list = map.get(w.code) ?? [];
    list.push(w);
    map.set(w.code, list);
  }
  return map;
}