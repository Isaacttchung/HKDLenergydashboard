export type ParkOpenClose = "OPEN" | "CLOSE";

/**
 * Park sheet column AA (remarks) with fallback to column Z (attendance):
 * Z = 0 → CLOSE, otherwise OPEN — same rule as the Power_Solar workbook formula.
 */
export function resolveParkOpenClose(
  attendance: number | null,
  remarks: unknown,
): ParkOpenClose {
  const text = String(remarks ?? "")
    .trim()
    .toUpperCase();
  if (text === "OPEN" || text === "CLOSE") {
    return text;
  }
  if (attendance !== null && attendance === 0) {
    return "CLOSE";
  }
  return "OPEN";
}

export function formatParkOpenCloseBracket(status: ParkOpenClose): string {
  return `[Park ${status}]`;
}