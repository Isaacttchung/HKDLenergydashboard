import type JSZip from "jszip";
import { POWER_SOLAR_MASTER_FILENAME } from "@/lib/raw-to-master/power-solar";
import { patchTableXmlRange } from "@/lib/raw-to-master/exceljs-table-xml-preserve";

/** OOXML tables hosted on summary/data sheets (not CCP/Hotel/Park/HCCP). */
const POWER_SOLAR_HOSTED_TABLES: Array<{
  sheetName: string;
  tableFile: string;
  endColumn: string;
}> = [
  { sheetName: "Park vs Hotel", tableFile: "table3.xml", endColumn: "D" },
  { sheetName: "Data", tableFile: "table4.xml", endColumn: "F" },
];

export function isPowerSolarMasterWorkbook(masterWorkbookPath: string): boolean {
  return masterWorkbookPath.replace(/\\/g, "/").endsWith(POWER_SOLAR_MASTER_FILENAME);
}

function lastRowFromDimension(ref: string | undefined): number | null {
  if (!ref) return null;
  const m = ref.match(/:([A-Z]+)(\d+)$/i);
  if (!m) return null;
  const n = Number(m[2]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function tableRangeRef(endColumn: string, lastRow: number): string {
  return `A1:${endColumn}${lastRow}`;
}

/**
 * Grow table3/table4 row bounds to match Park vs Hotel / Data sheet dimensions so
 * Excel does not repair hosted table XML after Mode A saves.
 */
export async function patchPowerSolarHostedTableRanges(
  zip: JSZip,
  sheetNameToPath: Map<string, string>,
): Promise<void> {
  for (const { sheetName, tableFile, endColumn } of POWER_SOLAR_HOSTED_TABLES) {
    const rel = sheetNameToPath.get(sheetName);
    if (!rel) continue;

    const sheetXml = await zip.file(`xl/${rel}`)?.async("string");
    if (!sheetXml) continue;

    const dimensionRef = sheetXml.match(
      /<dimension ref="([^"]+)"[^/]*\/>/,
    )?.[1];
    const lastRow = lastRowFromDimension(dimensionRef);
    if (lastRow === null) continue;

    const tablePath = `xl/tables/${tableFile}`;
    const tableBytes = await zip.file(tablePath)?.async("nodebuffer");
    if (!tableBytes) continue;

    const rangeRef = tableRangeRef(endColumn, lastRow);
    const patched = patchTableXmlRange(tableBytes.toString("utf8"), rangeRef);
    zip.file(tablePath, patched);
  }
}