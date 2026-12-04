import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatWarningLine,
  sortWarningsForDisplay,
  uniqueWarningsForDisplay,
} from "@/lib/upload-warnings-ui";
import type { RawCsvWarning } from "@/lib/raw-csv-validation";

describe("formatWarningLine", () => {
  it("formats one short line per warning", () => {
    const w: RawCsvWarning = {
      code: "CUMULATIVE_DECREASE",
      file: "Mercury_Park.csv",
      column: "ThemePark.S205A_Tx_A#Real Energy#kWh",
    };
    const line = formatWarningLine(w);
    assert.match(line, /^Cumulative kWh decreased: Mercury_Park\.csv — /);
    assert.ok(line.split("\n").length === 1);
  });

  it("appends point count for low data warnings", () => {
    const line = formatWarningLine({
      code: "LOW_DATA_COUNT",
      file: "SS200_TxA_1.csv",
      column: "Meter#kWh",
      detail: "dataCount=42 (threshold 70)",
    });
    assert.match(line, /Data loss detected:/);
    assert.match(line, /\(42 pts\)$/);
  });
});

describe("uniqueWarningsForDisplay", () => {
  it("drops duplicate display lines from distinct columns with same truncated label", () => {
    const base =
      "Modbus.SerialConnection2.16:ThemePark.SS207_TxA#Reactive Energy#kWh";
    const unique = uniqueWarningsForDisplay([
      {
        code: "LOW_DATA_COUNT",
        file: "SS207_TxA",
        column: `${base}#A`,
        detail: "dataCount=61 (threshold 70)",
      },
      {
        code: "LOW_DATA_COUNT",
        file: "SS207_TxA",
        column: `${base}#B`,
        detail: "dataCount=61 (threshold 70)",
      },
    ]);
    assert.equal(unique.length, 1);
  });
});

describe("sortWarningsForDisplay", () => {
  it("orders by code then file", () => {
    const sorted = sortWarningsForDisplay([
      {
        code: "LOW_DATA_COUNT",
        file: "b.csv",
        column: "x",
      },
      {
        code: "CUMULATIVE_DECREASE",
        file: "a.csv",
        column: "y",
      },
    ]);
    assert.equal(sorted[0]?.code, "CUMULATIVE_DECREASE");
  });
});