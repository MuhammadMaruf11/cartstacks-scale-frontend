// Pure helpers for bulk-selection UX (P7). Kept free of React/antd so the rules
// are unit-testable.

export const BULK_MAX_PRODUCTS = 100;
export const BULK_MAX_ORDERS = 50;

export type BulkOutcome = "updated" | "unchanged" | "skipped" | "failed";
export interface BulkSummary {
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
}

/**
 * Accepts the table's new full key list unless it would exceed `limit`.
 * Returns the list to store and whether the request was refused.
 */
export function applySelection(
  next: readonly (string | number)[],
  limit: number,
): { keys: string[]; refused: boolean } {
  const keys = Array.from(new Set(next.map(String)));
  if (keys.length > limit) return { keys: [], refused: true };
  return { keys, refused: false };
}

/** Honest scope sentence: never implies that every filtered record is selected. */
export function describeScope(args: {
  selected: number;
  pageRows: number;
  filteredTotal?: number;
  noun: string; // "product" | "order"
}): string {
  const { selected, pageRows, filteredTotal, noun } = args;
  const plural = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const parts = [`${plural(selected)} selected`];
  if (pageRows > 0) {
    parts.push(`the header checkbox selects only the ${plural(pageRows)} visible on this page`);
  }
  if (typeof filteredTotal === "number" && filteredTotal > pageRows) {
    parts.push(`${plural(filteredTotal)} match the current filters — the rest are NOT selected`);
  }
  return parts.join(" · ");
}

export type BulkVerdict = "nothing" | "success" | "partial" | "failed";

/** Overall verdict for the completion state. */
export function verdictFor(s: BulkSummary): BulkVerdict {
  const total = s.updated + s.unchanged + s.skipped + s.failed;
  if (total === 0) return "nothing";
  if (s.updated === 0 && s.failed + s.skipped > 0 && s.unchanged === 0) return "failed";
  if (s.failed + s.skipped > 0) return "partial";
  return "success";
}

// Mirror of the backend policy (bulk.util.ts BULK_ORDER_FORWARD). The backend is
// the authority; this only decides which rows are worth offering for selection.
export const BULK_ORDER_FORWARD: Record<string, string> = {
  PENDING: "CONFIRMED",
  CONFIRMED: "PROCESSING",
  PROCESSING: "READY_TO_SHIP",
  READY_TO_SHIP: "SHIPPED",
};
export const canAdvanceInBulk = (status: string) => status in BULK_ORDER_FORWARD;
