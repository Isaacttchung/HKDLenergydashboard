import type { Top10MeterSeries } from "@/lib/datastore/parsers/hkdl-top10-parser";

export function normalizeTop10LocationDisplay(value: string): string {
  return value
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Grouping key for WebSS_Data column B (Location) — exact text after whitespace normalize. */
export function top10LocationGroupKey(location: string, meterId: string): string {
  return normalizeTop10LocationDisplay(location) || meterId;
}

/**
 * Sum meter rows that share the same Location name, then treat each group as one
 * building for Top 10 ranking (dashboard chart + daily PDF section 6).
 */
export function aggregateTop10MetersByLocation(
  meters: Top10MeterSeries[],
): Top10MeterSeries[] {
  const groups = new Map<
    string,
    {
      displayLocation: string;
      primaryMeterId: string;
      readingsByDate: Record<string, number>;
    }
  >();

  for (const meter of meters) {
    const displayLocation =
      normalizeTop10LocationDisplay(meter.location) || meter.meterId;
    const key = top10LocationGroupKey(meter.location, meter.meterId);

    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        displayLocation,
        primaryMeterId: meter.meterId,
        readingsByDate: { ...meter.readingsByDate },
      });
      continue;
    }

    for (const [date, value] of Object.entries(meter.readingsByDate)) {
      existing.readingsByDate[date] =
        (existing.readingsByDate[date] ?? 0) + value;
    }
  }

  return [...groups.values()].map(
    ({ displayLocation, primaryMeterId, readingsByDate }) => ({
      meterId: primaryMeterId,
      location: displayLocation,
      readingsByDate,
    }),
  );
}