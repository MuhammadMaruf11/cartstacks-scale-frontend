export const PRODUCT_IMPORT_ROW_LABEL: Record<string, string> = {
  VALID: "Ready",
  INVALID: "Invalid",
  PROCESSING: "Processing",
  CREATED: "Created",
  UPDATED: "Updated",
  SKIPPED: "No changes",
  FAILED: "Failed",
};
export const PRODUCT_IMPORT_ROW_COLOR: Record<string, string> = {
  VALID: "blue",
  INVALID: "red",
  PROCESSING: "orange",
  CREATED: "green",
  UPDATED: "cyan",
  SKIPPED: "default",
  FAILED: "red",
};
export const PRODUCT_IMPORT_BATCH_LABEL: Record<string, string> = {
  PREVIEWED: "Awaiting confirmation",
  PROCESSING: "Importing",
  COMPLETED: "Completed",
  COMPLETED_WITH_ERRORS: "Completed with errors",
  CANCELLED: "Discarded",
};
export const PRODUCT_IMPORT_BATCH_COLOR: Record<string, string> = {
  PREVIEWED: "blue",
  PROCESSING: "orange",
  COMPLETED: "green",
  COMPLETED_WITH_ERRORS: "gold",
  CANCELLED: "default",
};

export const PRODUCT_IMPORT_LEASE_MS = 10 * 60 * 1000;

export interface ProductImportActions {
  canConfirm: boolean;
  canDiscard: boolean;
  canRetry: boolean;
  hasFailedDownload: boolean;
}

/** What may be offered for a batch (the server re-checks every one of these). */
export function productImportActions(b: {
  status: string;
  validRows?: number;
  invalidRows?: number;
  failedRows?: number;
  lockedAt?: string | null;
}, nowMs = Date.now()): ProductImportActions {
  const lockedAtMs = b.lockedAt ? Date.parse(b.lockedAt) : NaN;
  const expiredProcessingLease =
    b.status === "PROCESSING" &&
    Number.isFinite(lockedAtMs) &&
    nowMs - lockedAtMs > PRODUCT_IMPORT_LEASE_MS;
  return {
    canConfirm: b.status === "PREVIEWED" && (b.validRows ?? 0) > 0,
    canDiscard: b.status === "PREVIEWED",
    // 11DM-FIX: rows a crashed run never reached stay VALID on a settled batch; the server retries them too
    canRetry:
      (b.status === "COMPLETED_WITH_ERRORS" && (b.failedRows ?? 0) + (b.validRows ?? 0) > 0) ||
      expiredProcessingLease,
    hasFailedDownload: (b.invalidRows ?? 0) + (b.failedRows ?? 0) > 0,
  };
}
