import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeStagedUploadFiles,
  stagedUploadFileKey,
} from "@/lib/upload/staged-upload-queue";

function file(name: string): File {
  return new File(["x"], name, { type: "application/octet-stream" });
}

test("stagedUploadFileKey normalizes copy suffix", () => {
  assert.equal(
    stagedUploadFileKey("SS200_TxA_1 (2).csv"),
    stagedUploadFileKey("SS200_TxA_1.csv"),
  );
});

test("mergeStagedUploadFiles accumulates and replaces by name", () => {
  const first = mergeStagedUploadFiles([], [file("a.csv"), file("b.csv")]);
  assert.equal(first.length, 2);

  const second = mergeStagedUploadFiles(first, [file("c.csv"), file("b.csv")]);
  assert.deepEqual(
    second.map((f) => f.name),
    ["a.csv", "b.csv", "c.csv"],
  );
  assert.notEqual(second[1], first[1]);
});