import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import {
  MASTER_ROLL_FORWARD_REQUIRES_FULL_SET,
  validatePartialMasterUpload,
} from "@/lib/upload/partial-master-upload-guard";
import { extractMasterLatestDateFromBuffer } from "@/lib/upload/extract-workbook-latest-date";

const MASTER_DIR = path.join(process.cwd(), "data/master-sheets");

describe("validatePartialMasterUpload", () => {
  it("allows partial upload when workbook still covers host history", async () => {
    const gasPath = path.join(MASTER_DIR, "HCCP_Gas_Consumption_report.xlsx");
    const buffer = await readFile(gasPath);
    const reject = await validatePartialMasterUpload({
      hostLatestDate: "2099-01-01",
      files: [{ canonical: "HCCP_Gas_Consumption_report.xlsx", buffer }],
      isFullBatch: false,
    });
    assert.equal(reject, null);
  });

  it("rejects roll-forward unless all four masters are uploaded", async () => {
    const top10 = await readFile(path.join(MASTER_DIR, "HKDL_Top_10.xlsx"));
    const latest = extractMasterLatestDateFromBuffer("HKDL_Top_10.xlsx", top10);
    assert.ok(latest);
    const hostLatest = "1900-01-01";
    const reject = await validatePartialMasterUpload({
      hostLatestDate: hostLatest,
      files: [{ canonical: "HKDL_Top_10.xlsx", buffer: top10 }],
      isFullBatch: false,
    });
    assert.ok(reject);
    assert.equal(reject?.code, MASTER_ROLL_FORWARD_REQUIRES_FULL_SET);
  });

  it("allows re-upload of full-length workbook for partial correction", async () => {
    const gasPath = path.join(MASTER_DIR, "HCCP_Gas_Consumption_report.xlsx");
    const buffer = await readFile(gasPath);
    const onDiskLatest = extractMasterLatestDateFromBuffer(
      "HCCP_Gas_Consumption_report.xlsx",
      buffer,
    );
    assert.ok(onDiskLatest);
    const reject = await validatePartialMasterUpload({
      hostLatestDate: onDiskLatest,
      files: [{ canonical: "HCCP_Gas_Consumption_report.xlsx", buffer }],
      isFullBatch: false,
    });
    assert.equal(reject, null);
  });
});