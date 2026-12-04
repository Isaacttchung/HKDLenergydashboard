import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyUploadBatch,
  RAW_CONVERSION_FEED_IN_MASTER,
} from "./batch-classifier";
import { EXPECTED_RAW_LOGICAL_IDS } from "@/lib/raw-data-config";
import { EXPECTED_MASTER_SHEET_FILES } from "@/lib/master-sheets-config";

const RAW_SAMPLE_NAMES = EXPECTED_RAW_LOGICAL_IDS.map(
  (id) => `${id}_20261027040135_19aa.csv`,
);

describe("classifyUploadBatch", () => {
  it("accepts all four masters", () => {
    const result = classifyUploadBatch([...EXPECTED_MASTER_SHEET_FILES]);
    assert.equal(result.kind, "master_replace");
  });

  it("accepts partial master batch (1–4 workbooks)", () => {
    const result = classifyUploadBatch([EXPECTED_MASTER_SHEET_FILES[0]]);
    assert.equal(result.kind, "master_replace");
    if (result.kind === "master_replace") {
      assert.equal(result.isPartial, true);
      assert.deepEqual(result.masters, [EXPECTED_MASTER_SHEET_FILES[0]]);
    }
  });

  it("marks full master batch as not partial", () => {
    const result = classifyUploadBatch([...EXPECTED_MASTER_SHEET_FILES]);
    if (result.kind === "master_replace") {
      assert.equal(result.isPartial, false);
    }
  });

  it("accepts 26 raws + HCCP Gas Capacity + feed-in", () => {
    const result = classifyUploadBatch([
      ...RAW_SAMPLE_NAMES,
      "HCCP Gas Capacity.csv",
      RAW_CONVERSION_FEED_IN_MASTER,
    ]);
    assert.equal(result.kind, "raw_conversion");
  });

  it("rejects 26 raws + feed-in without HCCP Gas Capacity", () => {
    const result = classifyUploadBatch([
      ...RAW_SAMPLE_NAMES,
      RAW_CONVERSION_FEED_IN_MASTER,
    ]);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.match(result.error, /HCCP Gas Capacity/i);
    }
  });

  it("rejects 26 raws without feed-in", () => {
    const result = classifyUploadBatch(RAW_SAMPLE_NAMES);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.match(result.error, /feed-in/i);
    }
  });

  it("rejects feed-in without 26 raws", () => {
    const result = classifyUploadBatch([RAW_CONVERSION_FEED_IN_MASTER]);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.match(result.error, /HCCP Gas Capacity|26 EMS/i);
    }
  });

  it("rejects raw mixed with non-feed-in master", () => {
    const result = classifyUploadBatch([
      RAW_SAMPLE_NAMES[0],
      "HKDL_Top_10.xlsx",
    ]);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.match(result.error, /Mixed batch/i);
    }
  });

  it("rejects incomplete raw set with feed-in", () => {
    const result = classifyUploadBatch([
      RAW_SAMPLE_NAMES[0],
      RAW_CONVERSION_FEED_IN_MASTER,
    ]);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.match(result.error, /Incomplete raw|HCCP Gas Capacity/i);
    }
  });

  it("accepts EMS export filename variants for Daily1, gas capacity, and feed-in", () => {
    const names = [...RAW_SAMPLE_NAMES];
    names[0] = "CCP_HCCP_Daily1_c1c7.csv";
    const result = classifyUploadBatch([
      ...names,
      "HCCP_Gas_Capacity_dd5f.csv",
      "HKDL_Daily_Feed-in_Tariff_Report_acc8.xlsx",
    ]);
    assert.equal(result.kind, "raw_conversion");
  });

  it("accepts Mode C mobile gasoline/diesel workbook alone", () => {
    const result = classifyUploadBatch([
      "FY20-26_Mobile_Gasoline_Diesel_data_sent.xlsx",
    ]);
    assert.equal(result.kind, "mobile_fuels");
  });

  it("rejects mobile fuels mixed with masters", () => {
    const result = classifyUploadBatch([
      "FY20-26_Mobile_Gasoline_Diesel_data_sent.xlsx",
      EXPECTED_MASTER_SHEET_FILES[0],
    ]);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.match(result.error, /Mode C|Mixed batch/i);
    }
  });

  it("accepts both Mode C workbooks together", () => {
    const result = classifyUploadBatch([
      "FY20-26_Mobile_Gasoline_Diesel_data_sent.xlsx",
      "52. Disney Monthly Utilities Consumption-20260926.xlsx",
    ]);
    assert.equal(result.kind, "mobile_fuels");
  });

  it("accepts utilities consumption workbook alone", () => {
    const result = classifyUploadBatch([
      "Disney Monthly Utilities Consumption-20260926.xlsx",
    ]);
    assert.equal(result.kind, "mobile_fuels");
  });

  it("ignores optional CCP_COP_kWh when 28 raw batch files are present", () => {
    const result = classifyUploadBatch([
      ...RAW_SAMPLE_NAMES,
      "HCCP Gas Capacity.csv",
      RAW_CONVERSION_FEED_IN_MASTER,
      "CCP_COP_kWh_20261027040135_19aa.csv",
    ]);
    assert.equal(result.kind, "raw_conversion");
  });

  it("lists unrecognized filenames on failure", () => {
    const result = classifyUploadBatch(["totally_wrong_file.dat"]);
    assert.equal(result.kind, "invalid");
    if (result.kind === "invalid") {
      assert.deepEqual(result.unrecognized, ["totally_wrong_file.dat"]);
    }
  });
});
