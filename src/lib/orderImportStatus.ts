// Display helpers for third-party order import (PURE, unit-testable). Labels only; the server decides every status.

export const IMPORT_ROW_LABEL: Record<string, string> = {
  VALID: "Ready to import",
  INVALID: "Invalid",
  DUPLICATE: "Duplicate",
  IMPORTED: "Imported",
  FAILED: "Failed",
};

export const IMPORT_ROW_COLOR: Record<string, string> = {
  VALID: "blue",
  INVALID: "red",
  DUPLICATE: "orange",
  IMPORTED: "green",
  FAILED: "volcano",
};

export const IMPORT_BATCH_LABEL: Record<string, string> = {
  PREVIEWED: "Previewed (not imported)",
  PROCESSING: "In progress",
  COMPLETED: "Completed",
  COMPLETED_WITH_ERRORS: "Completed with errors",
  CANCELLED: "Discarded",
};

export const IMPORT_BATCH_COLOR: Record<string, string> = {
  PREVIEWED: "gold",
  PROCESSING: "processing",
  COMPLETED: "green",
  COMPLETED_WITH_ERRORS: "volcano",
  CANCELLED: "default",
};

/** Buttons available for a batch, from its status and row counts. Mirrors (never replaces) the server checks. */
export function importActions(batch: { status: string; validRows?: number; failedRows?: number }) {
  const valid = batch.validRows ?? 0;
  const failed = batch.failedRows ?? 0;
  return {
    canConfirm: (batch.status === "PREVIEWED" || batch.status === "PROCESSING") && valid > 0,
    canRetry: (batch.status === "COMPLETED_WITH_ERRORS" || batch.status === "PROCESSING") && failed > 0,
    canDiscard: batch.status === "PREVIEWED",
  };
}

/**
 * 11DG: the rows table keeps the previous page on screen while the next one loads (placeholderData), which is right for
 * paging / changing the status filter of ONE batch. It must never show the rows of a DIFFERENT batch under the new
 * batch's header (a new preview, or another batch opened from the history). The query key is
 * ["order-imports", "rows", batchId, status, page]; keep the previous data only when its batch id is the same.
 */
export function keepRowsPlaceholder<T>(batchId: string | undefined, previous: T | undefined, previousKey: readonly unknown[] | undefined): T | undefined {
  return previousKey && batchId !== undefined && previousKey[2] === batchId ? previous : undefined;
}

/**
 * 11DH: what the import panel may show. While the permission set is still loading nothing is known, so no upload form,
 * template download or history is shown (it used to render the full upload UI for that moment, even for a user without
 * orders.import). Display only: the server enforces orders.import on every import route.
 */
export function importPanelState(isLoading: boolean, canImport: boolean): "loading" | "denied" | "ready" {
  if (isLoading) return "loading";
  return canImport ? "ready" : "denied";
}

// ---- 11DL: pure helpers for the import panel (display only; the server decides every status and limit) ----

/** Same limit as the server (IMPORT_MAX_BYTES). The server still enforces it; this only avoids a pointless upload. */
export const IMPORT_MAX_FILE_BYTES = 2 * 1024 * 1024;

/** Client-side pre-check of a chosen file. null = acceptable. The dropzone's `accept` does not stop a dropped file. */
export function importFileProblem(file: { name: string; size: number }): string | null {
  if (!/\.csv$/i.test(file.name)) return "Only CSV files (.csv) are supported";
  if (file.size === 0) return "The file is empty";
  if (file.size > IMPORT_MAX_FILE_BYTES) return "The file is larger than 2 MB";
  return null;
}

/** Order total as the server stored it, always with 2 decimals ("৳598.50", not "৳598.5"). */
export function formatImportAmount(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) return "—";
  return `৳${Number(v).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** The last page that exists (>= 1). A filter change or a settled run can leave the current page past the end. */
export function clampPage(page: number, total: number, pageSize: number): number {
  const last = Math.max(1, Math.ceil((total || 0) / Math.max(1, pageSize)));
  return Math.min(Math.max(1, page), last);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * What to tell the operator when a confirm / retry run stops. `batch` is the batch in the LAST response of the run and
 * `hasMore` its flag. Success is claimed only when nothing failed; failed rows and an unfinished run are reported as such.
 */
export function importRunOutcome(
  kind: "confirm" | "retry",
  batch: { status?: string; importedRows?: number; failedRows?: number; invalidRows?: number; duplicateRows?: number; validRows?: number } | null | undefined,
  hasMore: boolean,
): { level: "success" | "warning"; message: string } {
  const label = kind === "confirm" ? "Import" : "Retry";
  if (!batch) return { level: "success", message: `${label} finished` };
  const imported = batch.importedRows ?? 0;
  const failed = batch.failedRows ?? 0;
  if (hasMore || batch.status === "PROCESSING") {
    const left = batch.validRows ?? 0;
    return {
      level: "warning",
      message: `${label} paused${left ? ` with ${plural(left, "row", "rows")} still ready` : ""}. Press ${kind === "confirm" ? "Confirm import" : "Retry failed rows"} again to continue.`,
    };
  }
  if (failed > 0 || batch.status === "COMPLETED_WITH_ERRORS") {
    return {
      level: "warning",
      message: `${label} finished: ${plural(imported, "order", "orders")} imported, ${plural(failed, "row", "rows")} failed. Check the Failed rows below, then retry.`,
    };
  }
  const skipped = (batch.invalidRows ?? 0) + (batch.duplicateRows ?? 0);
  return {
    level: "success",
    message: `${label} finished: ${plural(imported, "order", "orders")} imported as Pending and Unpaid${skipped ? `; ${plural(skipped, "row", "rows")} skipped (invalid or duplicate)` : ""}.`,
  };
}

/** The notice shown above the rows of a batch, from its status and counters (null = nothing to add). */
export function importBatchNotice(batch: { status: string; validRows?: number; failedRows?: number }): { type: "info" | "warning"; message: string; description?: string } | null {
  const valid = batch.validRows ?? 0;
  const failed = batch.failedRows ?? 0;
  if (batch.status === "PREVIEWED") {
    return valid > 0
      ? {
          type: "info",
          message: "Preview only: nothing has been imported yet.",
          description: `Confirm will create ${valid} order(s) as Pending and Unpaid. Stock, coupons and payments are not changed.`,
        }
      : {
          type: "warning",
          message: "No rows are ready to import.",
          description: "Every row is invalid or a duplicate. Fix the file (see the Reason column) and upload it again.",
        };
  }
  if (failed > 0 && (batch.status === "COMPLETED_WITH_ERRORS" || batch.status === "PROCESSING")) {
    return { type: "warning", message: `${failed} row(s) failed.`, description: "Use the Failed filter to see why, then Retry failed rows." };
  }
  if (batch.status === "CANCELLED") return { type: "info", message: "This preview was discarded. Nothing was imported." };
  return null;
}
