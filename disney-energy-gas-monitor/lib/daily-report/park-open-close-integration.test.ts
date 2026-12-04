import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getDailyContext } from "@/lib/daily-context";
import { buildDailyReportPayload } from "@/lib/daily-report/build-daily-report-data";
import { clearDataStoreCache } from "@/lib/datastore/master-sheet-store";

describe("daily report Park OPEN/CLOSE labels", () => {
  it("2023-10-11 is CLOSE in master and PDF payload", async () => {
    clearDataStoreCache();
    const context = await getDailyContext("2023-10-11");
    assert.equal(context?.parkOpenClose, "CLOSE");

    const payload = await buildDailyReportPayload("2023-10-11");
    assert.ok(payload);
    assert.equal(payload.currentYearParkOpenCloseLabel, "[Park CLOSE]");
    assert.equal(payload.priorYearParkOpenCloseLabel, "[Park CLOSE]");
    assert.equal(typeof payload.summaryRow.hccpKwh, "number");
  });
});