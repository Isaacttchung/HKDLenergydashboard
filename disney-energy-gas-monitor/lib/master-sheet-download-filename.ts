import type { ExpectedMasterSheetFile } from "@/lib/expected-master-sheet-files";

/** Golden download names (team / SharePoint); `.xlsx` added for Content-Disposition. */
export const MASTER_SHEET_DOWNLOAD_DISPLAY_NAME: Record<
  ExpectedMasterSheetFile,
  string
> = {
  "HCCP_Gas_Consumption_report.xlsx": "HCCP Gas Consumption report",
  "HKDL_Daily_Feed-in_Tariff_Report.xlsx": "HKDL Daily Feed-in Tariff Report",
  "HKDL_Power_Solar_consumption_report.xlsx":
    "HKDL Power_Solar consumption report",
  "HKDL_Top_10.xlsx": "HKDL Top_10",
};

export function masterSheetDownloadFilename(
  canonical: ExpectedMasterSheetFile,
): string {
  return `${MASTER_SHEET_DOWNLOAD_DISPLAY_NAME[canonical]}.xlsx`;
}

export function masterSheetDownloadLabel(
  canonical: ExpectedMasterSheetFile,
): string {
  return MASTER_SHEET_DOWNLOAD_DISPLAY_NAME[canonical];
}