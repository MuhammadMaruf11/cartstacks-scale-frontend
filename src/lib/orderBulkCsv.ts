// PHASE 11EF - CSV bulk order management: pure helpers for the admin page (no React), unit-tested.
// The server decides everything; this only shapes what is SHOWN and which corrections are sent back.

export interface BulkError {
  row: number;
  field: string;
  message: string;
}
export interface BulkRow {
  rowNumber: number;
  cells: Record<string, string>;
}
export interface BulkOrder {
  id: string;
  groupIndex: number;
  operation: "CREATE" | "UPDATE" | "DELETE" | null;
  platformName: string | null;
  platformOrderId: string | null;
  orderNumber: string | null;
  status: string;
  errors: BulkError[];
  warnings: string[];
  summary: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  changes: { field: string; before: string | null; after: string | null; masked?: boolean }[];
  orderId: string | null;
  attempts: number;
  processedAt: string | null;
  rows: BulkRow[];
}
export interface BulkBatch {
  id: string;
  fileName: string;
  status: string;
  revision: number;
  totalRows: number;
  totalOrders: number;
  createOps: number;
  updateOps: number;
  deleteOps: number;
  validOrders: number;
  invalidOrders: number;
  unchangedOrders: number;
  createdOrders: number;
  updatedOrders: number;
  deletedOrders: number;
  partialOrders: number;
  failedOrders: number;
  warnings: string[] | null;
  lockedAt: string | null;
  createdAt: string;
  completedAt: string | null;
  orders?: BulkOrder[];
}

export const BULK_MAX_ORDERS = 500;
export const BULK_MAX_BYTES = 5 * 1024 * 1024;

export const BULK_BATCH_LABEL: Record<string, string> = {
  PREVIEWED: "Ready to review",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  COMPLETED_WITH_ERRORS: "Completed with errors",
  CANCELLED: "Discarded",
};
export const BULK_BATCH_COLOR: Record<string, string> = {
  PREVIEWED: "blue",
  PROCESSING: "processing",
  COMPLETED: "green",
  COMPLETED_WITH_ERRORS: "gold",
  CANCELLED: "default",
};
export const BULK_ORDER_LABEL: Record<string, string> = {
  VALID: "Valid",
  INVALID: "Invalid",
  UNCHANGED: "No change",
  PROCESSING: "Processing",
  CREATED: "Created",
  UPDATED: "Updated",
  DELETED: "Deleted",
  PARTIAL: "Partly done",
  FAILED: "Failed",
};
export const BULK_ORDER_COLOR: Record<string, string> = {
  VALID: "green",
  INVALID: "red",
  UNCHANGED: "default",
  PROCESSING: "processing",
  CREATED: "green",
  UPDATED: "green",
  DELETED: "green",
  PARTIAL: "orange",
  FAILED: "red",
};
export const BULK_OP_COLOR: Record<string, string> = { CREATE: "green", UPDATE: "blue", DELETE: "red" };

export const BULK_LEASE_MS = 5 * 60 * 1000;

export interface BulkActions {
  canConfirm: boolean;
  canDiscard: boolean;
  canCorrect: boolean;
  canRetry: boolean;
  canContinue: boolean;
  hasErrorReport: boolean;
}

/** What may be offered for a batch (the server re-checks every one of these). */
export function bulkActions(b: Pick<BulkBatch, "status" | "validOrders" | "invalidOrders" | "failedOrders" | "partialOrders" | "lockedAt">, nowMs = Date.now()): BulkActions {
  const locked = b.lockedAt ? Date.parse(b.lockedAt) : NaN;
  const leaseFree = !Number.isFinite(locked) || nowMs - locked > BULK_LEASE_MS;
  return {
    canConfirm: b.status === "PREVIEWED" && b.validOrders > 0,
    canDiscard: b.status === "PREVIEWED",
    canCorrect: b.status === "PREVIEWED",
    canContinue: b.status === "PROCESSING" && b.validOrders > 0 && leaseFree,
    canRetry: (b.status === "COMPLETED_WITH_ERRORS" && b.failedOrders > 0) || (b.status === "PROCESSING" && b.validOrders === 0 && leaseFree),
    hasErrorReport: b.invalidOrders + b.failedOrders + b.partialOrders > 0,
  };
}

export type BulkFilter = "ALL" | "VALID" | "INVALID" | "NO_CHANGE" | "DONE" | "PROBLEM";

export function filterOrders(orders: BulkOrder[], f: BulkFilter): BulkOrder[] {
  switch (f) {
    case "VALID": return orders.filter((o) => o.status === "VALID");
    case "INVALID": return orders.filter((o) => o.status === "INVALID");
    case "NO_CHANGE": return orders.filter((o) => o.status === "UNCHANGED");
    case "DONE": return orders.filter((o) => ["CREATED", "UPDATED", "DELETED"].includes(o.status));
    case "PROBLEM": return orders.filter((o) => ["INVALID", "FAILED", "PARTIAL"].includes(o.status));
    default: return orders;
  }
}

export interface FlatError extends BulkError {
  key: string;
  orderIndex: number;
  status: string;
  operation: string | null;
  orderRef: string;
}

export const orderRef = (o: Pick<BulkOrder, "platformName" | "platformOrderId" | "orderNumber">) =>
  `${o.platformName ?? "?"} / ${o.platformOrderId ?? o.orderNumber ?? "(no id)"}`;

/** Every problem of the batch as one list: row, column, reason (sorted by row). */
export function flattenErrors(orders: BulkOrder[], statuses?: string[]): FlatError[] {
  const out: FlatError[] = [];
  for (const o of orders) {
    if (statuses && !statuses.includes(o.status)) continue;
    for (const e of o.errors ?? []) {
      out.push({ ...e, key: `${e.row}|${e.field}|${out.length}`, orderIndex: o.groupIndex, status: o.status, operation: o.operation, orderRef: orderRef(o) });
    }
  }
  return out.sort((a, b) => a.row - b.row || a.field.localeCompare(b.field));
}

export const cellOf = (orders: BulkOrder[], row: number, field: string): string => {
  for (const o of orders) {
    const r = o.rows.find((x) => x.rowNumber === row);
    if (r) return r.cells?.[field] ?? "";
  }
  return "";
};

export const draftKey = (row: number, field: string) => `${row}|${field}`;

/** Only the cells whose text really changed are sent (a draft equal to the stored cell is dropped). */
export function buildEdits(drafts: Record<string, string>, orders: BulkOrder[]): { rowNumber: number; field: string; value: string }[] {
  const out: { rowNumber: number; field: string; value: string }[] = [];
  for (const [k, value] of Object.entries(drafts)) {
    const i = k.indexOf("|");
    const rowNumber = Number(k.slice(0, i));
    const field = k.slice(i + 1);
    if (!Number.isInteger(rowNumber) || !field) continue;
    if (cellOf(orders, rowNumber, field) !== value) out.push({ rowNumber, field, value });
  }
  return out.sort((a, b) => a.rowNumber - b.rowNumber);
}

export function progressPercent(b: Pick<BulkBatch, "totalOrders" | "validOrders" | "invalidOrders" | "unchangedOrders">): number {
  const toRun = b.totalOrders - b.invalidOrders - b.unchangedOrders;
  if (toRun <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round(((toRun - b.validOrders) / toRun) * 100)));
}

export const COLUMN_REFERENCE: { name: string; required: string; note: string }[] = [
  { name: "operation", required: "Always", note: "CREATE, UPDATE or DELETE. One operation per order." },
  { name: "platform", required: "Always", note: "Daraz, Facebook Shop ... or Bikubuy as the website channel value (UPDATE / DELETE only)." },
  { name: "platform_order_id", required: "CREATE; UPDATE / DELETE unless order_number is given", note: "The platform's own order id: the external reference. Rows with the same platform + id form one order." },
  { name: "order_number", required: "Website orders; optional for UPDATE / DELETE", note: "The internal order number (e.g. BK-000321). Leave blank on CREATE: it is assigned for you." },
  { name: "customer_name, customer_phone, shipping_address", required: "CREATE", note: "Repeat on every row of the order (blank repeats are fine). On UPDATE a blank cell keeps the current value." },
  { name: "customer_email", required: "No", note: "Optional." },
  { name: "sku", required: "Each item row", note: "Must match an existing product variation SKU." },
  { name: "variation", required: "No", note: "Optional cross-check: if given it must match the SKU's variation (e.g. Red / M)." },
  { name: "quantity, unit_price", required: "Each item row", note: "Whole quantity; unit price as a plain amount (450 or 450.50, no commas or symbols)." },
  { name: "discount, delivery_charge, platform_fee", required: "No", note: "Order level. Total = items - discount + delivery_charge + platform_fee. platform_fee cannot be changed on an existing order." },
  { name: "order_total", required: "No", note: "Optional cross-check against the computed total." },
  { name: "payment_method, payment_status", required: "No", note: "payment_status: UNPAID, PAID, PARTIALLY_PAID, REFUNDED, FAILED." },
  { name: "status", required: "No", note: "New orders start as PENDING (or CONFIRMED / CANCELLED); later moves follow the normal order workflow via UPDATE." },
  { name: "delete_reason", required: "No", note: "DELETE only. Third-party orders cannot be deleted; website orders only when CANCELLED." },
];
