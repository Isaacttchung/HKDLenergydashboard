import assert from "node:assert/strict";
import { execSync } from "child_process";
import { copyFileSync, mkdtempSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { describe, it } from "node:test";
import {
  ensurePowerSolarDateRow,
  getPowerSolarSheet,
} from "@/lib/raw-to-master/power-solar-excel";
import {
  loadExcelWorkbook,
  saveExcelWorkbook,
} from "@/lib/raw-to-master/exceljs-preserve";
import { POWER_SOLAR_SHEET_CONFIG } from "@/lib/raw-to-master/power-solar-mappings";

const POWER_SOLAR = join(
  process.cwd(),
  "data/master-sheets/HKDL_Power_Solar_consumption_report.xlsx",
);

describe("stripCalcChainFromPackage via Power Solar save", () => {
  it("removes calcChain part and package references", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ps-calc-"));
    const copyPath = join(dir, "power-solar.xlsx");
    copyFileSync(POWER_SOLAR, copyPath);

    const wb = await loadExcelWorkbook(copyPath);
    for (const area of ["CCP", "HCCP", "Hotel", "Park"] as const) {
      ensurePowerSolarDateRow(
        getPowerSolarSheet(wb, area),
        "2099-12-01",
        POWER_SOLAR_SHEET_CONFIG[area].headerRowIndex + 1,
      );
    }
    await saveExcelWorkbook(wb, copyPath, ["CCP", "HCCP", "Hotel", "Park"]);

    const listing = execSync(`unzip -l "${copyPath}"`, { encoding: "utf8" });
    assert.doesNotMatch(listing, /calcChain\.xml/);

    const rels = execSync(`unzip -p "${copyPath}" xl/_rels/workbook.xml.rels`, {
      encoding: "utf8",
    });
    assert.doesNotMatch(rels, /calcChain/);

    const ct = execSync(
      `unzip -p "${copyPath}" "\\[Content_Types\\].xml"`,
      { encoding: "utf8" },
    );
    assert.doesNotMatch(ct, /calcChain/);
  });
});