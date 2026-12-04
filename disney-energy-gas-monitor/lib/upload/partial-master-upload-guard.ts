import { access } from "fs/promises";
import path from "path";
import {
  EXPECTED_MASTER_SHEET_FILES,
  type ExpectedMasterSheetFile,
  MASTER_SHEETS_DIR,
} from "@/lib/master-sheets-config";
import {
  extractMasterLatestDateFromBuffer,
  extractMasterLatestDateFromFile,
} from "@/lib/upload/extract-workbook-latest-date";

export const MASTER_ROLL_FORWARD_REQUIRES_FULL_SET =
  "MASTER_ROLL_FORWARD_REQUIRES_FULL_SET";
export const MASTER_WOULD_TRUNCATE_HISTORY = "MASTER_WOULD_TRUNCATE_HISTORY";
export const MASTER_PARTIAL_REQUIRES_HOST_DATE =
  "MASTER_PARTIAL_REQUIRES_HOST_DATE";
export const MASTER_ROLL_FORWARD_DATE_MISMATCH =
  "MASTER_ROLL_FORWARD_DATE_MISMATCH";

export interface MasterUploadFile {
  canonical: ExpectedMasterSheetFile;
  buffer: Buffer;
}

export interface PartialMasterUploadRejection {
  error: string;
  code: string;
  message: string;
  hostLatestDate?: string;
  batchLatestDate?: string;
  workbook?: string;
  hostWorkbookLatestDate?: string;
  uploadWorkbookLatestDate?: string;
}

/**
 * Mode B partial uploads: 1–4 masters allowed only when rules from team plan #2 pass.
 */
export async function validatePartialMasterUpload(options: {
  hostLatestDate: string | null;
  files: MasterUploadFile[];
  isFullBatch: boolean;
}): Promise<PartialMasterUploadRejection | null> {
  const { hostLatestDate, files, isFullBatch } = options;

  if (files.length === 0) {
    return {
      error: "No master workbooks to save",
      code: "MASTER_EMPTY_BATCH",
      message: "No master workbooks to save",
    };
  }

  if (!hostLatestDate && !isFullBatch) {
    return {
      error: "Partial master upload not allowed yet",
      code: MASTER_PARTIAL_REQUIRES_HOST_DATE,
      message:
        "Upload all four master workbooks together before using partial (1–4 file) corrections.",
    };
  }

  const perFileLatest = new Map<ExpectedMasterSheetFile, string | null>();
  let batchLatest: string | null = null;

  for (const { canonical, buffer } of files) {
    const latest = extractMasterLatestDateFromBuffer(canonical, buffer);
    perFileLatest.set(canonical, latest);
    if (latest && (!batchLatest || latest > batchLatest)) {
      batchLatest = latest;
    }
  }

  if (hostLatestDate && batchLatest && batchLatest > hostLatestDate) {
    if (!isFullBatch) {
      return {
        error: "New EMS date requires all four masters",
        code: MASTER_ROLL_FORWARD_REQUIRES_FULL_SET,
        hostLatestDate,
        batchLatestDate: batchLatest,
        message:
          `Host latest EMS date is ${hostLatestDate}, but this upload latest is ${batchLatest}. ` +
          "Upload all four master workbooks in one batch to advance the dashboard date.",
      };
    }

    const uploadedMaxDates = [...perFileLatest.values()].filter(
      (d): d is string => Boolean(d),
    );
    const mismatched = uploadedMaxDates.some((d) => d !== batchLatest);
    if (mismatched && uploadedMaxDates.length === EXPECTED_MASTER_SHEET_FILES.length) {
      return {
        error: "Master dates do not align for roll-forward",
        code: MASTER_ROLL_FORWARD_DATE_MISMATCH,
        hostLatestDate,
        batchLatestDate: batchLatest,
        message:
          `All four masters must share the same latest date when advancing past ${hostLatestDate}. ` +
          `This batch peaks at ${batchLatest} but not every workbook matches.`,
      };
    }
  }

  for (const { canonical, buffer } of files) {
    const uploadLatest = perFileLatest.get(canonical);
    const onDiskPath = path.join(MASTER_SHEETS_DIR, canonical);
    try {
      await access(onDiskPath);
    } catch {
      continue;
    }

    const onDiskLatest = await extractMasterLatestDateFromFile(
      canonical,
      onDiskPath,
    );
    if (
      onDiskLatest &&
      uploadLatest &&
      uploadLatest < onDiskLatest
    ) {
      return {
        error: "Upload would remove newer master history",
        code: MASTER_WOULD_TRUNCATE_HISTORY,
        workbook: canonical,
        hostWorkbookLatestDate: onDiskLatest,
        uploadWorkbookLatestDate: uploadLatest,
        message:
          `${canonical} on the host runs through ${onDiskLatest}, but the uploaded file ends at ${uploadLatest}. ` +
          "Use a full workbook that keeps all dates through the host latest, or pull the host copy first.",
      };
    }
  }

  return null;
}