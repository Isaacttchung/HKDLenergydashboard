import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Top10MeterSeries } from "@/lib/datastore/parsers/hkdl-top10-parser";
import {
  aggregateTop10MetersByLocation,
  top10LocationGroupKey,
} from "@/lib/top10-location-aggregate";
import { buildTop10BuildingChart } from "@/lib/top10-building-chart";

describe("aggregateTop10MetersByLocation", () => {
  it("merges meters with the same location text", () => {
    const meters: Top10MeterSeries[] = [
      {
        meterId: "M1",
        location: "Building Alpha",
        readingsByDate: { "2026-11-01": 100, "2026-11-02": 50 },
      },
      {
        meterId: "M2",
        location: "Building Alpha",
        readingsByDate: { "2026-11-01": 30, "2026-11-02": 10 },
      },
      {
        meterId: "M3",
        location: "Building Beta",
        readingsByDate: { "2026-11-01": 200 },
      },
    ];

    const aggregated = aggregateTop10MetersByLocation(meters);
    assert.equal(aggregated.length, 2);

    const alpha = aggregated.find((m) => m.location === "Building Alpha");
    assert.ok(alpha);
    assert.equal(alpha.readingsByDate["2026-11-01"], 130);
    assert.equal(alpha.readingsByDate["2026-11-02"], 60);
  });

  it("does not merge different location strings", () => {
    assert.notEqual(
      top10LocationGroupKey("Tower A", "a"),
      top10LocationGroupKey("Tower A Extended", "b"),
    );
    assert.notEqual(
      top10LocationGroupKey("Building Alpha", "a"),
      top10LocationGroupKey("building alpha", "b"),
    );
  });
});

describe("buildTop10BuildingChart ranking", () => {
  it("ranks aggregated buildings not individual meters", () => {
    const meters: Top10MeterSeries[] = [
      {
        meterId: "low-a",
        location: "Camp",
        readingsByDate: { "2026-11-03": 10 },
      },
      {
        meterId: "low-b",
        location: "Camp",
        readingsByDate: { "2026-11-03": 15 },
      },
      {
        meterId: "high",
        location: "Hotel X",
        readingsByDate: { "2026-11-03": 40 },
      },
    ];

    const chart = buildTop10BuildingChart(
      meters,
      "day",
      "2026-11-03",
      "2026-11-03",
    );
    assert.ok(chart);
    assert.equal(chart.data.length, 2);
    assert.equal(chart.data[0]?.fullLabel, "Hotel X");
    assert.equal(chart.data[1]?.fullLabel, "Camp");
    const campPoint = chart.data.find((d) => d.fullLabel === "Camp");
    assert.equal(campPoint?.["2026-11-03"], 25);
  });
});