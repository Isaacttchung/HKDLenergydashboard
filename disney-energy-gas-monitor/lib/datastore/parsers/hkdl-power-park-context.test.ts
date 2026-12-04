import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import * as XLSX from "xlsx";
import { parseHkdlPowerParkContexts } from "@/lib/datastore/parsers/hkdl-power-park-context";

const MASTER = path.join(
  process.cwd(),
  "data/master-sheets/HKDL_Power_Solar_consumption_report.xlsx",
);

describe("parseHkdlPowerParkContexts", () => {
  it("reads OPEN/CLOSE from bundled Power_Solar master", () => {
    const workbook = XLSX.read(readFileSync(MASTER), { type: "buffer" });
    const contexts = parseHkdlPowerParkContexts(workbook);

    assert.equal(contexts["2026-10-14"]?.parkOpenClose, "OPEN");
    assert.equal(contexts["2025-09-24"]?.parkOpenClose, "CLOSE");
  });
});