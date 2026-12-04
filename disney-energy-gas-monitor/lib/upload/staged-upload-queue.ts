import { sanitizeUploadFilename } from "@/lib/upload/batch-classifier";

/** Stable queue key — same display name replaces an earlier pick. */
export function stagedUploadFileKey(filename: string): string {
  return sanitizeUploadFilename(filename).toLowerCase();
}

export function mergeStagedUploadFiles(
  existing: readonly File[],
  incoming: readonly File[],
): File[] {
  const byKey = new Map<string, File>();
  for (const file of existing) {
    byKey.set(stagedUploadFileKey(file.name), file);
  }
  for (const file of incoming) {
    byKey.set(stagedUploadFileKey(file.name), file);
  }
  return [...byKey.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}