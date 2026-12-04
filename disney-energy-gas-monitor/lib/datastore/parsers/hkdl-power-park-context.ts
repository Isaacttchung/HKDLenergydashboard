import type { WorkBook } from "xlsx";
import * as XLSX from "xlsx";
import type { DailyContext } from "@/lib/daily-context";
import { excelSerialToDate, parseMetricValue } from "@/lib/datastore/parsers/excel-utils";
import {
  resolveParkOpenClose,
  type ParkOpenClose,
} from "@/lib/park-open-close";
import { PS_PARK_COL } from "@/lib/raw-to-master/power-solar-context";
import { POWER_SOLAR_SHEET_CONFIG } from "@/lib/raw-to-master/power-solar-mappings";

function cellValue(sheet: XLSX.WorkSheet, row: number, col: number): unknown {
  return sheet[XLSX.utils.encode_cell({ r: row, c: col })]?.v;
}

/** Park sheet Z + AA per report date for PDF section 1 OPEN/CLOSE labels. */
export function parseHkdlPowerParkContexts(
  workbook: WorkBook,
): Record<string, DailyContext> {
  const sheet = workbook.Sheets.Park;
  if (!sheet?.["!ref"]) {
    return {};
  }

  const firstDataRow = POWER_SOLAR_SHEET_CONFIG.Park.headerRowIndex + 1;
  const range = XLSX.utils.decode_range(sheet["!ref"]);
  const contexts: Record<string, DailyContext> = {};

  for (let row = firstDataRow; row <= range.e.r; row += 1) {
    const date = excelSerialToDate(cellValue(sheet, row, 0));
    if (!date) continue;

    const attendance = parseMetricValue(cellValue(sheet, row, PS_PARK_COL.attendance), {
      treatZeroAsMissing: false,
    });
    const remarks = cellValue(sheet, row, PS_PARK_COL.remarks);
    const parkOpenClose: ParkOpenClose = resolveParkOpenClose(attendance, remarks);

    contexts[date] = {
      ...(contexts[date] ?? {}),
      parkOpenClose,
    };
  }

  return contexts;
}