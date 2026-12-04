import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { clearDataStoreCache } from "@/lib/datastore/master-sheet-store";
import {
  EXPECTED_MASTER_SHEET_FILES,
  resolveExpectedMasterSheetFilename,
  MASTER_SHEETS_DIR,
} from "@/lib/master-sheets-config";
import { getMasterSheetsHostStatus } from "@/lib/master-sheets-status";
import { classifyUploadBatch } from "@/lib/upload/batch-classifier";
import {
  checkDuplicateUploadDate,
  parseReplaceExisting,
} from "@/lib/upload/duplicate-date-guard";
import {
  checkOutOfOrderUpload,
  parseConfirmOutOfOrderUpload,
} from "@/lib/upload/out-of-order-upload-guard";
import {
  extractMasterBatchDataDate,
  extractRawReportDateFromFiles,
} from "@/lib/upload/extract-batch-data-date";
import { saveMasterSnapshotForDate } from "@/lib/upload/date-snapshot-store";
import {
  extractPrimaryHccpGasCapacityCsv,
  readHccpGasCapacitySupplements,
} from "@/lib/upload/extract-hccp-gas-from-form";
import {
  validatePartialMasterUpload,
  type MasterUploadFile,
} from "@/lib/upload/partial-master-upload-guard";
import {
  GAS_CAPACITY_PREFLIGHT_CODE,
  parseSkipGasConversion,
  preflightHccpGasCapacityForConsumption,
} from "@/lib/upload/hccp-gas-capacity-preflight";
import {
  clearGasolineDieselStoreCache,
  saveGasolineDieselWorkbookUpload,
} from "@/lib/mobile-fuels/gasoline-diesel-store";
import { isMobileGasolineDieselUploadFilename } from "@/lib/mobile-fuels/gasoline-diesel-filename";
import { saveTgmjWorkbookUpload, clearTgmjStoreCache } from "@/lib/monthly-utilities-gas/tgmj-store";
import { MODE_C_SOFT_WARNING_CODE } from "@/lib/upload/mode-c-upload-types";
import {
  checkModeCUploadSoftWarnings,
  parseConfirmModeCSoftWarnings,
} from "@/lib/upload/mode-c-upload-guard";
import { isMonthlyUtilitiesConsumptionFilename } from "@/lib/monthly-utilities-gas/utilities-consumption-filename";
import { handleRawConversionUpload } from "@/lib/upload/raw-upload-stub";
import {
  checkMasterSheetUploadToken,
  isMasterSheetUploadTokenRequired,
} from "@/lib/upload/upload-token-auth";

export const runtime = "nodejs";

const MAX_BYTES = 40 * 1024 * 1024;

function sanitizeFilename(raw: string): string | null {
  const base = path.basename(raw);
  if (!base || base !== raw.replace(/^.*[/\\]/, "")) return null;
  if (base.includes("..")) return null;
  const lower = base.toLowerCase();
  if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls")) return null;
  return base;
}

export async function GET() {
  try {
    const host = await getMasterSheetsHostStatus();

    return NextResponse.json({
      requiresToken: isMasterSheetUploadTokenRequired(),
      expected: host.expected.map(({ name, present, modifiedAt, sizeBytes }) => ({
        name,
        present,
        modifiedAt,
        sizeBytes,
      })),
      directory: "data/master-sheets",
      masterSheetsDirectory: host.masterSheetsDirectory,
      workingDirectory: host.workingDirectory,
      latestReportDate: host.latestReportDate,
      earliestDataDate: host.earliestDataDate,
      extraSpreadsheetFiles: host.extraSpreadsheetFiles,
    });
  } catch (error) {
    console.error("Master sheets status error:", error);
    return NextResponse.json(
      { error: "Could not read master sheets folder" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const authFail = checkMasterSheetUploadToken(request, {
    formToken: String(form.get("uploadToken") ?? ""),
  });
  if (authFail) return authFail;
  return handleUpload(form);
}

async function handleUpload(form: FormData) {
  const entries = form.getAll("files");
  if (entries.length === 0) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }

  const files: File[] = entries.filter((e): e is File => e instanceof File);
  const replaceExisting = parseReplaceExisting(form);
  const confirmOutOfOrder = parseConfirmOutOfOrderUpload(form);
  const confirmModeCSoftWarnings = parseConfirmModeCSoftWarnings(form);
  const classification = classifyUploadBatch(files.map((f) => f.name));

  if (classification.kind === "invalid") {
    const {
      error,
      missing,
      uploaded,
      requiredCount,
      extraMasters,
      unrecognized,
      ignoredOptional,
    } = classification;
    return NextResponse.json(
      {
        error,
        ...(missing ? { missing } : {}),
        ...(uploaded ? { uploaded } : {}),
        ...(requiredCount !== undefined ? { requiredCount } : {}),
        ...(extraMasters ? { extraMasters } : {}),
        ...(unrecognized?.length ? { unrecognized } : {}),
        ...(ignoredOptional?.length ? { ignoredOptional } : {}),
      },
      { status: 400 },
    );
  }

  if (classification.kind === "mobile_fuels") {
    const gasolineFile = files.find(
      (f) => f instanceof File && isMobileGasolineDieselUploadFilename(f.name),
    );
    const utilitiesFile = files.find(
      (f) => f instanceof File && isMonthlyUtilitiesConsumptionFilename(f.name),
    );
    if (!(gasolineFile instanceof File) && !(utilitiesFile instanceof File)) {
      return NextResponse.json(
        { error: "No recognized Mode C workbook found" },
        { status: 400 },
      );
    }

    const saved: string[] = [];
    const messages: string[] = [];

    try {
      const gasolineBuffer =
        gasolineFile instanceof File
          ? Buffer.from(await gasolineFile.arrayBuffer())
          : null;
      const utilitiesBuffer =
        utilitiesFile instanceof File
          ? Buffer.from(await utilitiesFile.arrayBuffer())
          : null;

      const softWarning = await checkModeCUploadSoftWarnings({
        gasolineBuffer,
        gasolineFilename: gasolineFile instanceof File ? gasolineFile.name : null,
        utilitiesBuffer,
        utilitiesFilename:
          utilitiesFile instanceof File ? utilitiesFile.name : null,
        confirmModeCSoftWarnings,
      });
      if (softWarning) {
        return NextResponse.json(
          {
            error: "Mode C upload needs confirmation",
            code: MODE_C_SOFT_WARNING_CODE,
            modeCSoftWarning: true,
            unchangedFileLabels: softWarning.unchangedFileLabels,
            outdated: softWarning.outdated,
            message: softWarning.message,
          },
          { status: 409 },
        );
      }

      if (gasolineFile instanceof File && gasolineBuffer) {
        const store = await saveGasolineDieselWorkbookUpload(gasolineBuffer);
        saved.push(gasolineFile.name);
        messages.push(
          `Gasoline/diesel: ${Object.keys(store).length} month buckets`,
        );
        clearGasolineDieselStoreCache();
      }
      if (utilitiesFile instanceof File && utilitiesBuffer) {
        const bundle = await saveTgmjWorkbookUpload(utilitiesBuffer);
        saved.push(utilitiesFile.name);
        messages.push(
          `Utilities gas (TGMJ): ${Object.keys(bundle.store).length} months`,
        );
        clearTgmjStoreCache();
      }
      // Mode C only updates fuel JSON — do not clear master workbook cache (30s+ reload).
      revalidatePath("/");
      return NextResponse.json({
        ok: true,
        mode: "mobile_fuels",
        saved,
        message: `Mode C data loaded. ${messages.join("; ")}.`,
      });
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not parse Mode C workbook",
        },
        { status: 400 },
      );
    }
  }

  if (classification.kind === "raw_conversion") {
    const incomingDate = await extractRawReportDateFromFiles(files);
    const duplicate = await checkDuplicateUploadDate({
      incomingDate,
      replaceExisting,
    });
    if (duplicate) {
      return NextResponse.json(
        {
          error: "Duplicate data date",
          duplicateDate: duplicate.duplicateDate,
          message: duplicate.message,
        },
        { status: 409 },
      );
    }

    const outOfOrder = await checkOutOfOrderUpload({
      incomingDate,
      replaceExisting,
      confirmOutOfOrder,
    });
    if (outOfOrder) {
      return NextResponse.json(
        {
          error: "Out of order upload",
          code: "OUT_OF_ORDER",
          outOfOrder: true,
          incomingDate: outOfOrder.incomingDate,
          latestUploadDate: outOfOrder.latestUploadDate,
          message: outOfOrder.message,
        },
        { status: 409 },
      );
    }

    const skipGasConversion = parseSkipGasConversion(form);
    const capacitySupplementTexts = await readHccpGasCapacitySupplements(form);

    if (!skipGasConversion && incomingDate) {
      const primaryCapacityCsv = await extractPrimaryHccpGasCapacityCsv(files);
      if (primaryCapacityCsv) {
        const preflight = await preflightHccpGasCapacityForConsumption(
          incomingDate,
          primaryCapacityCsv,
          capacitySupplementTexts,
        );
        if (!preflight.ok) {
          return NextResponse.json(
            {
              error: "Missing gas capacity midnights",
              code: GAS_CAPACITY_PREFLIGHT_CODE,
              gasCapacityPreflight: true,
              consumptionDate: preflight.consumptionDate,
              missingDates: preflight.missingDates,
              message: preflight.message,
            },
            { status: 409 },
          );
        }
      }
    }

    const outcome = await handleRawConversionUpload(files, {
      replaceExisting,
      skipGasConversion,
      capacitySupplementTexts,
    });
    if (!outcome.ok) {
      return NextResponse.json(outcome.body, { status: outcome.status });
    }
    const host = await getMasterSheetsHostStatus();
    return NextResponse.json({
      ok: true,
      mode: "raw",
      saved: outcome.saved,
      warnings: outcome.warnings,
      logicalIds: outcome.logicalIds,
      downloadableAfterWarnings: outcome.downloadableAfterWarnings,
      gasManualEntry: outcome.gasManualEntry ?? null,
      latestDate: host.latestReportDate,
      earliestDate: host.earliestDataDate,
      message: outcome.message,
    });
  }

  if (classification.kind !== "master_replace") {
    return NextResponse.json(
      { error: "Internal error: expected master replace batch" },
      { status: 500 },
    );
  }

  const masterUploads: MasterUploadFile[] = [];
  const skipped: Array<{ name: string; reason: string }> = [];

  for (const entry of files) {
    if (!(entry instanceof File)) continue;

    const safeName = sanitizeFilename(entry.name);
    if (!safeName) {
      skipped.push({ name: entry.name, reason: "Invalid filename" });
      continue;
    }
    const canonicalName = resolveExpectedMasterSheetFilename(safeName);
    if (!canonicalName) {
      skipped.push({
        name: safeName,
        reason:
          "Not recognized as one of the four HKDL master sheets (check name matches gas, solar, power, or top 10)",
      });
      continue;
    }
    if (!classification.masters.includes(canonicalName)) {
      continue;
    }
    if (entry.size > MAX_BYTES) {
      skipped.push({ name: safeName, reason: "File too large (max 40 MB)" });
      continue;
    }

    masterUploads.push({
      canonical: canonicalName,
      buffer: Buffer.from(await entry.arrayBuffer()),
    });
  }

  if (masterUploads.length === 0) {
    return NextResponse.json(
      { error: "No master workbooks were recognized", skipped },
      { status: 400 },
    );
  }

  const hostBefore = await getMasterSheetsHostStatus();
  const partialReject = await validatePartialMasterUpload({
    hostLatestDate: hostBefore.latestReportDate,
    files: masterUploads,
    isFullBatch: !classification.isPartial,
  });
  if (partialReject) {
    return NextResponse.json(partialReject, { status: 400 });
  }

  const incomingDate = await extractMasterBatchDataDate(files);
  const duplicate = await checkDuplicateUploadDate({
    incomingDate,
    replaceExisting,
  });
  if (duplicate) {
    return NextResponse.json(
      {
        error: "Duplicate data date",
        duplicateDate: duplicate.duplicateDate,
        message: duplicate.message,
      },
      { status: 409 },
    );
  }

  await mkdir(MASTER_SHEETS_DIR, { recursive: true });

  const saved: string[] = [];

  for (const { canonical, buffer } of masterUploads) {
    await writeFile(path.join(MASTER_SHEETS_DIR, canonical), buffer);
    const originalName = files.find(
      (f) => resolveExpectedMasterSheetFilename(f.name) === canonical,
    )?.name;
    const safeName = originalName
      ? sanitizeFilename(originalName)
      : canonical;
    saved.push(
      safeName && safeName !== canonical
        ? `${safeName} → ${canonical}`
        : canonical,
    );
  }

  if (skipped.length > 0) {
    return NextResponse.json(
      {
        error: "Some files were skipped",
        skipped,
        saved,
      },
      { status: 400 },
    );
  }

  clearDataStoreCache();
  revalidatePath("/");

  if (incomingDate) {
    await saveMasterSnapshotForDate(incomingDate);
  }

  const host = await getMasterSheetsHostStatus();

  const partialNote = classification.isPartial
    ? ` (${saved.length} of ${EXPECTED_MASTER_SHEET_FILES.length} masters)`
    : "";

  return NextResponse.json({
    ok: true,
    mode: "master",
    partial: classification.isPartial,
    saved,
    warnings: [],
    downloadableAfterWarnings: [],
    latestDate: host.latestReportDate,
    earliestDate: host.earliestDataDate,
    masterSheetsDirectory: host.masterSheetsDirectory,
    workingDirectory: host.workingDirectory,
    extraSpreadsheetFiles: host.extraSpreadsheetFiles,
    message:
      host.latestReportDate != null
        ? `Master sheets updated on the host PC${partialNote}. Latest EMS report date is now ${host.latestReportDate}.`
        : `Master sheets updated on the host PC${partialNote}.`,
  });
}
