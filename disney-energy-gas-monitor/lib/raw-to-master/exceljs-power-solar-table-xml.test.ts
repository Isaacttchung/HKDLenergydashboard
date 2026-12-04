import assert from "node:assert/strict";
import { execSync } from "child_process";
import { copyFileSync, mkdtempSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { test } from "node:test";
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

function readTableRef(dir: string, copy: string, table: string): string {
  execSync(`rm -rf "${dir}" && mkdir -p "${dir}" && unzip -q "${copy}" -d "${dir}"`);
  const xml = readFileSync(join(dir, "xl/tables", table), "utf8");
  return xml.match(/\bref="([^"]+)"/)?.[1] ?? "";
}

test("Power Solar save preserves Table57 (table1) and hosted table refs", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ps-table-xml-"));
  const copyPath = join(dir, "power-solar.xlsx");
  copyFileSync(POWER_SOLAR, copyPath);

  const pristineT1 = readTableRef(join(dir, "u0"), copyPath, "table1.xml");

  const wb = await loadExcelWorkbook(copyPath);
  for (const area of ["CCP", "HCCP", "Hotel", "Park"] as const) {
    const sheet = getPowerSolarSheet(wb, area);
    ensurePowerSolarDateRow(
      sheet,
      "2099-12-01",
      POWER_SOLAR_SHEET_CONFIG[area].headerRowIndex + 1,
    );
  }
  await saveExcelWorkbook(wb, copyPath, ["CCP", "HCCP", "Hotel", "Park"]);

  const afterT1 = readTableRef(join(dir, "u1"), copyPath, "table1.xml");
  assert.equal(afterT1, pristineT1, "table1 ref must stay identical");
  assert.match(afterT1, /^T\d+:X\d+$/, "Table57 range on Park vs Hotel_Summary");

  const t3 = readFileSync(join(dir, "u1", "xl/tables/table3.xml"), "utf8");
  const t4 = readFileSync(join(dir, "u1", "xl/tables/table4.xml"), "utf8");
  assert.doesNotMatch(t3, /tableColumns count="2"/);
  assert.doesNotMatch(t4, /tableColumns count="2"/);

  const sheet6Dim = execSync(
    `unzip -p "${copyPath}" xl/worksheets/sheet6.xml`,
    { encoding: "utf8" },
  )
    .match(/<dimension ref="([^"]+)"[^/]*\/>/)?.[1];
  const lastRow = Number(sheet6Dim?.match(/:(\w+?)(\d+)$/)?.[2]);
  assert.ok(Number.isFinite(lastRow));
  assert.match(t3, new RegExp(`ref="A1:D${lastRow}"`));
});