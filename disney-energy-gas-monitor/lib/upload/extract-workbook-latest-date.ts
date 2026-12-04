import * as XLSX from "xlsx";
import type { ExpectedMasterSheetFile } from "@/lib/master-sheets-config";
import { resolveExpectedMasterSheetFilename } from "@/lib/master-sheets-config";
import { parseHkdlGasWorkbook } from "@/lib/datastore/parsers/hkdl-gas-parser";
import { parseHkdlPowerWorkbook } from "@/lib/datastore/parsers/hkdl-power-parser";
import { parseHkdlSolarWorkbook } from "@/lib/datastore/parsers/hkdl-solar-parser";
import { parseHkdlTop10Workbook } from "@/lib/datastore/parsers/hkdl-top10-parser";

function maxIsoDate(dates: string[]): string | null {
  if (dates.length === 0) return null;
  return dates.reduce((max, d) => (d > max ? d : max), dates[0]);
}

export function extractMasterLatestDateFromWorkbook(
  canonicalName: ExpectedMasterSheetFile,
  workbook: XLSX.WorkBook,
): string | null {
  switch (canonicalName) {
    case "HKDL_Top_10.xlsx": {
      const parsed = parseHkdlTop10Workbook(workbook);
      return maxIsoDate(parsed.dates);
    }
    case "HCCP_Gas_Consumption_report.xlsx": {
      const parsed = parseHkdlGasWorkbook(workbook);
      return maxIsoDate(parsed.records.map((r) => r.date));
    }
    case "HKDL_Daily_Feed-in_Tariff_Report.xlsx": {
      const parsed = parseHkdlSolarWorkbook(workbook);
      return maxIsoDate(parsed.records.map((r) => r.date));
    }
    case "HKDL_Power_Solar_consumption_report.xlsx": {
      const parsed = parseHkdlPowerWorkbook(workbook);
      return maxIsoDate(parsed.map((r) => r.date));
    }
    default:
      return null;
  }
}

export function extractMasterLatestDateFromBuffer(
  canonicalName: ExpectedMasterSheetFile,
  buffer: Buffer,
): string | null {
  try {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    return extractMasterLatestDateFromWorkbook(canonicalName, workbook);
  } catch {
    return null;
  }
}

export async function extractMasterLatestDateFromFile(
  canonicalName: ExpectedMasterSheetFile,
  filePath: string,
): Promise<string | null> {
  const { readFile } = await import("fs/promises");
  const buffer = await readFile(filePath);
  return extractMasterLatestDateFromBuffer(canonicalName, buffer);
}

/** Max data date across uploaded master workbooks in a Mode B batch. */
export async function extractMasterBatchDataDate(
  files: File[],
): Promise<string | null> {
  let batchMax: string | null = null;

  for (const file of files) {
    const canonical = resolveExpectedMasterSheetFilename(file.name);
    if (!canonical) continue;

    const buffer = Buffer.from(await file.arrayBuffer());
    const latest = extractMasterLatestDateFromBuffer(canonical, buffer);
    if (!latest) continue;
    if (batchMax === null || latest > batchMax) {
      batchMax = latest;
    }
  }

  return batchMax;
}