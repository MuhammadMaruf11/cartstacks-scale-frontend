// PHASE 08B - historical order import: pure helpers for the admin page (no React, no network), unit-tested.
// The server (Phase 08A) decides everything; this file only shapes what is SHOWN and which options are SENT.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type HistBatchStatus = "PREVIEWED" | "PROCESSING" | "COMPLETED" | "COMPLETED_WITH_ERRORS" | "CANCELLED";
export type HistRowStatus = "VALID" | "INVALID" | "DUPLICATE" | "IMPORTED" | "FAILED";

export interface HistBatch {
  id: string;
  source: string;
  adapter: string;
  fileName: string;
  fileSize: number;
  status: HistBatchStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  importedRows: number;
  failedRows: number;
  createdAt: string;
  confirmedAt?: string | null;
  completedAt?: string | null;
  createdBy?: { id: string; name: string } | null;
  /** PHASE 08C: derived by the server from status + counters + lease. Absent on responses from an older server. */
  recovery?: HistRecovery;
}
export type HistRecoveryState = "PENDING" | "PROCESSING" | "INTERRUPTED" | "PARTIALLY_COMPLETED" | "FAILED" | "COMPLETED" | "DISCARDED";
export type HistRecoveryAction = "confirm" | "resume" | "retryFailed" | "retryRow" | "discard";
export interface HistRecovery {
  state: HistRecoveryState;
  interruptedReason: "LEASE_EXPIRED" | "STOPPED" | null;
  leaseActive: boolean;
  leaseExpiresAt: string | null;
  counts: { total: number; pending: number; imported: number; failed: number; duplicate: number; invalid: number };
  progressPercent: number;
  expired: boolean;
  actions: Record<HistRecoveryAction, boolean>;
  blocked: Partial<Record<HistRecoveryAction, string>>;
  discardNeedsConfirmation: boolean;
}
export interface HistWarning { code: string; message: string }
export interface HistRow {
  id: string;
  rowNumber: number;
  legacyOrderId: string | null;
  status: HistRowStatus;
  errors: string[] | null;
  warnings: HistWarning[];
  orderId: string | null;
  orderNumber: string | null;
  attempts: number;
  processedAt: string | null;
  originalDate: string | null;
  legacyStatus: string | null;
  mappedStatus: string | null;
  paymentLedger: "DISABLED" | "NO_PAYMENT_DATA" | "WILL_RECORD" | null;
  total: number | null;
  itemCount: number | null;
  /** PHASE 08C: row-level retry eligibility (the batch-level action must also allow it) */
  retryable?: boolean;
  retryBlockedReason?: string | null;
}
export interface HistDefaults {
  adapter: string;
  fieldAliases: Record<string, Record<string, string[]>>;
  statusMap: Record<string, string>;
  paymentStatusMap: Record<string, string>;
  orderStatuses: string[];
  paymentStatuses: string[];
  limits: { maxBytes: number; maxOrders: number; maxLinesPerOrder: number; maxRecords: number; maxOrderBytes: number; maxConcurrentPreviews: number };
  options: Record<string, string>;
  guarantees: string[];
}
export interface HistPreview {
  batch: HistBatch;
  options: Record<string, any>;
  summary: {
    totalRows: number; valid: number; invalid: number; duplicate: number;
    warningCounts: Record<string, number>;
    lines: { matched: number; unmatched: number; ambiguous: number };
    paymentLedger: { enabled: boolean; ordersWithRecords: number; recordsToCreate: number; ordersWithoutPaymentData: number | null; note: string };
    customerLinks: { mode: string; linkable: number; withoutMatch: number; withoutEmail: number };
    statusMapping: { legacy: string | null; mapped: string; count: number }[];
    paymentStatusMapping: { legacy: string | null; mapped: string; count: number }[];
  };
  invalidRows: { rowNumber: number; legacyOrderId: string | null; errors: string[] | null }[];
  sameFileAlreadyUploaded: { batchId: string; status: string; at: string } | null;
  rows: { items: HistRow[]; total: number; page: number; limit: number };
}
export interface HistRunResult { batch: HistBatch; processedThisCall: number; hasMore: boolean; row?: HistRow }

// ------------------------------------------------------------------------------------------------ labels
export const HIST_BATCH_LABEL: Record<string, string> = {
  PREVIEWED: "Preview (nothing imported)", PROCESSING: "Importing", COMPLETED: "Completed", COMPLETED_WITH_ERRORS: "Completed with errors", CANCELLED: "Discarded",
};
export const HIST_BATCH_COLOR: Record<string, string> = {
  PREVIEWED: "blue", PROCESSING: "gold", COMPLETED: "green", COMPLETED_WITH_ERRORS: "orange", CANCELLED: "default",
};
export const HIST_STATE_LABEL: Record<HistRecoveryState, string> = {
  PENDING: "Pending (preview)", PROCESSING: "Importing", INTERRUPTED: "Interrupted", PARTIALLY_COMPLETED: "Partially completed", FAILED: "Failed", COMPLETED: "Completed", DISCARDED: "Discarded",
};
export const HIST_STATE_COLOR: Record<HistRecoveryState, string> = {
  PENDING: "blue", PROCESSING: "gold", INTERRUPTED: "magenta", PARTIALLY_COMPLETED: "orange", FAILED: "red", COMPLETED: "green", DISCARDED: "default",
};
export const HIST_ROW_LABEL: Record<string, string> = { VALID: "Ready", INVALID: "Invalid", DUPLICATE: "Duplicate", IMPORTED: "Imported", FAILED: "Failed" };
export const HIST_ROW_COLOR: Record<string, string> = { VALID: "green", INVALID: "red", DUPLICATE: "default", IMPORTED: "green", FAILED: "volcano" };
export const HIST_LEDGER_LABEL: Record<string, string> = {
  DISABLED: "No ledger records", NO_PAYMENT_DATA: "No payment data (none created)", WILL_RECORD: "Ledger records will be created",
};
export const HIST_ROW_FILTERS = ["ALL", "VALID", "INVALID", "DUPLICATE", "IMPORTED", "FAILED"] as const;
export type HistRowFilter = (typeof HIST_ROW_FILTERS)[number];

export const HIST_TABLE_LABEL: Record<string, string> = {
  orders: "Orders", items: "Order items", customers: "Customers", addresses: "Addresses", products: "Products", variations: "Variations", payments: "Payments", shipments: "Shipments",
};

// ------------------------------------------------------------------------------------------------ file checks (before anything is uploaded)
export const HIST_FILE_EXT = [".json", ".ndjson", ".jsonl"];
export const HIST_FALLBACK_MAX_BYTES = 10 * 1024 * 1024;

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "-";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Returns an error message, or null when the file may be sent. The server re-checks everything. */
export function checkHistoricalFile(file: { name: string; size: number }, maxBytes: number = HIST_FALLBACK_MAX_BYTES): string | null {
  const name = (file.name ?? "").toLowerCase();
  if (!HIST_FILE_EXT.some((e) => name.endsWith(e))) return "Only .json, .ndjson or .jsonl files are supported.";
  if (file.size <= 0) return "The file is empty.";
  if (file.size > maxBytes) return `The file is ${formatBytes(file.size)}; the limit is ${formatBytes(maxBytes)}.`;
  return null;
}

// ------------------------------------------------------------------------------------------------ options
export const SOURCE_KEY_RE = /^[a-z0-9][a-z0-9_-]{1,38}[a-z0-9]$/;
export const PREFIX_RE = /^[A-Z0-9]{1,12}$/;
export const OFFSET_RE = /^([+-])(\d{2}):(\d{2})$/;

export interface HistOptionsForm {
  sourceKey: string;
  sourceLabel: string;
  orderNumberPrefix: string;
  utcOffset: string;
  linkCustomers: "EMAIL" | "NONE";
  /** Default false. Only an explicit user choice turns it on. */
  recordPayments: boolean;
  unmatchedProducts: "PLACEHOLDER" | "REJECT";
  /** legacy status word -> Bikubuy status; only entries that DIFFER from the server defaults are sent */
  statusMap: Record<string, string>;
  paymentStatusMap: Record<string, string>;
  /** table -> logical field -> column name; only non-empty overrides are sent */
  fields: Record<string, Record<string, string>>;
  /** legacy product id / SKU -> Bikubuy SKU */
  productMap: Record<string, string>;
}

export const emptyOptionsForm = (): HistOptionsForm => ({
  sourceKey: "", sourceLabel: "", orderNumberPrefix: "LEG", utcOffset: "+00:00", linkCustomers: "EMAIL",
  recordPayments: false, unmatchedProducts: "PLACEHOLDER", statusMap: {}, paymentStatusMap: {}, fields: {}, productMap: {},
});

export function validateOptionsForm(f: HistOptionsForm): string[] {
  const errs: string[] = [];
  if (!SOURCE_KEY_RE.test(f.sourceKey.trim().toLowerCase())) errs.push('Source key is required: 3-40 characters, lower-case letters, digits, "-" or "_" (for example "oldshop").');
  if (f.sourceLabel.trim().length > 60) errs.push("Source label can be at most 60 characters.");
  if (!PREFIX_RE.test(f.orderNumberPrefix.trim().toUpperCase())) errs.push("Order number prefix must be 1-12 letters or digits.");
  const m = OFFSET_RE.exec(f.utcOffset.trim());
  if (!m || Number(m[2]) > 14 || Number(m[3]) > 59) errs.push('Time zone offset must look like "+06:00" or "-05:00".');
  return errs;
}

const clean = (m: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k.trim(), String(v ?? "").trim()] as const).filter(([k, v]) => k !== "" && v !== ""));

/** The `options` JSON sent to the server. Only changes are included, so the server's own defaults keep applying to everything else. */
export function buildHistoricalOptions(f: HistOptionsForm, defaults?: Pick<HistDefaults, "statusMap" | "paymentStatusMap"> | null): Record<string, unknown> {
  const out: Record<string, unknown> = { sourceKey: f.sourceKey.trim().toLowerCase() };
  if (f.sourceLabel.trim()) out.sourceLabel = f.sourceLabel.trim();
  out.orderNumberPrefix = f.orderNumberPrefix.trim().toUpperCase();
  out.utcOffset = f.utcOffset.trim();
  out.linkCustomers = f.linkCustomers;
  out.recordPayments = f.recordPayments === true; // never anything but an explicit true
  out.unmatchedProducts = f.unmatchedProducts;
  const differs = (def: Record<string, string> | undefined) => (m: Record<string, string>) =>
    Object.fromEntries(Object.entries(clean(m)).filter(([k, v]) => !def || def[k.trim().toLowerCase()] !== v));
  const sm = differs(defaults?.statusMap)(f.statusMap);
  if (Object.keys(sm).length) out.statusMap = sm;
  const pm = differs(defaults?.paymentStatusMap)(f.paymentStatusMap);
  if (Object.keys(pm).length) out.paymentStatusMap = pm;
  const fields: Record<string, Record<string, string>> = {};
  for (const [table, map] of Object.entries(f.fields)) {
    const c = clean(map);
    if (Object.keys(c).length) fields[table] = c;
  }
  if (Object.keys(fields).length) out.fields = fields;
  const pmap = clean(f.productMap);
  if (Object.keys(pmap).length) out.productMap = pmap;
  return out;
}

/** "legacy=BIKUBUY" lines (or "legacy,BIKUBUY") -> map. Returns the map and the lines that could not be read. */
export function parseProductMapText(text: string): { map: Record<string, string>; bad: number[] } {
  const map: Record<string, string> = {};
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t) return;
    const m = /^([^=,;\t]+)[=,;\t]\s*(.+)$/.exec(t);
    if (!m || m[1].trim() === "" || m[2].trim() === "") bad.push(i + 1);
    else map[m[1].trim()] = m[2].trim();
  });
  return { map, bad };
}
export const productMapToText = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => `${k}=${v}`).join("\n");

// ------------------------------------------------------------------------------------------------ batch state -> allowed actions
export interface HistActions { canConfirm: boolean; canContinue: boolean; canRetry: boolean; canDiscard: boolean; isFinished: boolean }

/**
 * The server re-counts after every call: `validRows` = rows still waiting, `importedRows` / `failedRows` = settled rows.
 * The server stays the judge; this only decides which buttons are worth showing.
 */
export function histPending(b: Pick<HistBatch, "validRows">): number {
  return Math.max(b.validRows, 0);
}
export function histActions(b: HistBatch): HistActions {
  const pending = histPending(b);
  return {
    canConfirm: b.status === "PREVIEWED" && b.validRows > 0,
    canContinue: b.status === "PROCESSING" && pending > 0,
    canRetry: (b.status === "COMPLETED_WITH_ERRORS" || b.status === "PROCESSING") && b.failedRows > 0,
    canDiscard: b.status === "PREVIEWED",
    isFinished: b.status === "COMPLETED" || b.status === "CANCELLED" || (b.status === "COMPLETED_WITH_ERRORS" && pending === 0),
  };
}
// ------------------------------------------------------------------------------------------------ PHASE 08C recovery
/** State shown for a batch: the server's derived state, or (older server) a best-effort mapping of the stored status. */
export function histState(b: Pick<HistBatch, "status" | "importedRows" | "recovery">): HistRecoveryState {
  if (b.recovery?.state) return b.recovery.state;
  switch (b.status) {
    case "PREVIEWED": return "PENDING";
    case "PROCESSING": return "PROCESSING";
    case "COMPLETED": return "COMPLETED";
    case "COMPLETED_WITH_ERRORS": return b.importedRows > 0 ? "PARTIALLY_COMPLETED" : "FAILED";
    default: return "DISCARDED";
  }
}
export interface HistRecoveryActions {
  canConfirm: boolean; canResume: boolean; canRetryAll: boolean; canRetryRow: boolean; canDiscard: boolean;
  /** discarding must go through the confirmation dialog (batch already started) */
  discardNeedsConfirmation: boolean;
  blocked: Partial<Record<HistRecoveryAction, string>>;
}
/**
 * Recovery buttons come from the SERVER's `recovery.actions` (it knows the lease and retention). Without it (older server) nothing
 * recovery-specific is offered, so a button is never shown that the server has not allowed.
 */
export function histRecoveryActions(b: Pick<HistBatch, "recovery">): HistRecoveryActions {
  const r = b.recovery;
  return {
    canConfirm: !!r?.actions.confirm, canResume: !!r?.actions.resume, canRetryAll: !!r?.actions.retryFailed, canRetryRow: !!r?.actions.retryRow, canDiscard: !!r?.actions.discard,
    discardNeedsConfirmation: !!r?.discardNeedsConfirmation, blocked: r?.blocked ?? {},
  };
}
/** A row's Retry button: the row must be retryable AND the batch must allow row retry. Returns the reason when not. */
export function rowRetryState(row: Pick<HistRow, "retryable" | "retryBlockedReason" | "status">, batch: Pick<HistBatch, "recovery">): { allowed: boolean; reason: string | null } {
  if (row.status !== "FAILED") return { allowed: false, reason: null };
  if (row.retryable === false) return { allowed: false, reason: row.retryBlockedReason ?? "This row cannot be retried." };
  if (!batch.recovery?.actions.retryRow) return { allowed: false, reason: batch.recovery?.blocked.retryRow ?? null };
  return { allowed: true, reason: null };
}
/** Plain-language explanation of the batch situation for the banner at the top of the detail screen. */
export function histStateNotice(b: HistBatch): { type: "info" | "warning" | "error" | "success"; message: string; detail?: string } | null {
  const r = b.recovery;
  switch (histState(b)) {
    case "INTERRUPTED":
      return {
        type: "warning",
        message: `This import was interrupted: ${b.importedRows} order(s) are imported, ${histPending(b)} are still waiting.`,
        detail: r?.interruptedReason === "LEASE_EXPIRED"
          ? "The server stopped before it finished. Resume continues with the waiting rows only; orders already imported are never created again."
          : "It was stopped before it finished. Resume continues with the waiting rows only; orders already imported are never created again.",
      };
    case "PROCESSING": return { type: "info", message: "This batch is being processed right now.", detail: "Recovery actions become available if it stops." };
    case "PARTIALLY_COMPLETED": return { type: "warning", message: `${b.failedRows} order(s) failed; ${b.importedRows} were imported and are kept.`, detail: "Check the reason on each failed row, then retry that row or all failed rows." };
    case "FAILED": return { type: "error", message: `Nothing was imported: ${b.failedRows} order(s) failed.`, detail: "Check the reasons below, then retry." };
    case "COMPLETED": return { type: "success", message: `All ${b.importedRows} importable order(s) were imported.` };
    case "DISCARDED": return { type: "info", message: b.importedRows > 0 ? `Discarded. ${b.importedRows} order(s) imported earlier were kept as read-only history.` : "Discarded. Nothing was imported." };
    default: return null;
  }
}

/** Share of the importable rows that are settled (imported or failed). 0 while still a preview. */
export function histProgress(b: Pick<HistBatch, "status" | "validRows" | "importedRows" | "failedRows">): number {
  if (b.status === "PREVIEWED") return 0;
  const settled = b.importedRows + b.failedRows;
  const total = b.validRows + settled;
  if (!total) return 0;
  return Math.min(100, Math.round((settled / total) * 100));
}

/** Matches the server's confirm / retry loop: keep calling while `hasMore` and progress was made; stop at the safety cap. */
export const HIST_MAX_RUN_CALLS = 400; // 200 rows per call -> 80,000 rows, above the 50,000 ceiling
export function shouldContinueRun(last: { hasMore: boolean; processedThisCall: number }, calls: number, cancelled = false): boolean {
  return !cancelled && last.hasMore && last.processedThisCall > 0 && calls < HIST_MAX_RUN_CALLS;
}

// ------------------------------------------------------------------------------------------------ display
export const WARNING_LABEL: Record<string, string> = {};
export function warningSummary(counts: Record<string, number> | undefined): { code: string; count: number }[] {
  return Object.entries(counts ?? {}).map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}
export function totalWarnings(counts: Record<string, number> | undefined): number {
  return Object.values(counts ?? {}).reduce((n, c) => n + c, 0);
}
export function rowMatchesFilter(r: Pick<HistRow, "status">, f: HistRowFilter): boolean {
  return f === "ALL" || r.status === f;
}
export function formatMoney(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "-";
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Downloads a JSON object as a file in the browser (the sample bundle). Nothing is sent to the server. */
export function jsonFileContent(data: unknown): string {
  return JSON.stringify(data, null, 2);
}
/** The sample as NDJSON: one line per order, each carrying its own items / payments (a shape the backend accepts). */
export function sampleToNdjson(sample: { orders?: any[]; orderItems?: any[]; payments?: any[]; shipments?: any[]; customers?: any[]; addresses?: any[]; products?: any[] }): string {
  const lines = (sample.orders ?? []).map((o) => {
    const id = o.order_id ?? o.id;
    const mine = (arr?: any[]) => (arr ?? []).filter((x) => (x.order_id ?? x.orderId) === id);
    const customer = (sample.customers ?? []).find((c) => String(c.id) === String(o.customer_id));
    return JSON.stringify({ ...o, ...(customer ? { customer } : {}), items: mine(sample.orderItems), payments: mine(sample.payments), shipments: mine(sample.shipments) });
  });
  return lines.join("\n") + "\n";
}
