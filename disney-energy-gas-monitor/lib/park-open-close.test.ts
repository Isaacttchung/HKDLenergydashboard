import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatParkOpenCloseBracket,
  resolveParkOpenClose,
} from "@/lib/park-open-close";

describe("resolveParkOpenClose", () => {
  it("prefers AA remarks when present", () => {
    assert.equal(resolveParkOpenClose(22, "CLOSE"), "CLOSE");
    assert.equal(resolveParkOpenClose(0, "OPEN"), "OPEN");
  });

  it("uses Z attendance when remarks are missing", () => {
    assert.equal(resolveParkOpenClose(0, ""), "CLOSE");
    assert.equal(resolveParkOpenClose(15, null), "OPEN");
  });
});

describe("formatParkOpenCloseBracket", () => {
  it("formats PDF column suffix", () => {
    assert.equal(formatParkOpenCloseBracket("CLOSE"), "[Park CLOSE]");
  });
});