import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { masterSheetDownloadFilename } from "@/lib/master-sheet-download-filename";

describe("masterSheetDownloadFilename", () => {
  it("uses golden display names for all four masters", () => {
    assert.equal(
      masterSheetDownloadFilename("HCCP_Gas_Consumption_report.xlsx"),
      "HCCP Gas Consumption report.xlsx",
    );
    assert.equal(
      masterSheetDownloadFilename("HKDL_Power_Solar_consumption_report.xlsx"),
      "HKDL Power_Solar consumption report.xlsx",
    );
    assert.equal(
      masterSheetDownloadFilename("HKDL_Daily_Feed-in_Tariff_Report.xlsx"),
      "HKDL Daily Feed-in Tariff Report.xlsx",
    );
    assert.equal(
      masterSheetDownloadFilename("HKDL_Top_10.xlsx"),
      "HKDL Top_10.xlsx",
    );
  });
});