// Product-style order actions — Phase 11EG. PURE (no React, no imports) so it runs under plain Node and is unit-tested.
//
// Decides which actions a row / selection OFFERS from (a) what the order's state allows and (b) the signed-in user's
// permissions. It only hides what can never work; the server re-checks every rule on every request (a hidden button is never a
// security control), and bulk actions are additionally reviewed order by order with a dry run before anything is written.

export type OrderKind = "WEBSITE" | "THIRD_PARTY";

export interface ActionOrder {
  id?: string;
  status?: string | null;
  paymentStatus?: string | null;
  importSource?: string | null;
  creationChannel?: string | null;
  deletedAt?: string | null;
}

export interface ActionAccess {
  canView: boolean;
  canUpdate: boolean;
  canChangeStatus: boolean;
  canUseUpdateDialog: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canEditPricing: boolean;
  canBulk: boolean;
  /** 11EK: may record a payment (orders.update or orders.deliver). Falls back to canUpdate when not supplied. */
  canRecordPayment?: boolean;
}

/** Same definition as the server's classifyOrderKind(). */
export function orderKind(o: ActionOrder | null | undefined): OrderKind {
  if (!o) return "WEBSITE";
  if (o.importSource) return "THIRD_PARTY";
  if (o.creationChannel === "CSV_IMPORT" || o.creationChannel === "THIRD_PARTY") return "THIRD_PARTY";
  return "WEBSITE";
}

export const orderViewHref = (o: { id: string }) => `/admin/sales/orders/${o.id}`;
// 11EK: ONE edit screen for every order (Website and third-party): /admin/sales/orders/:id/edit.
export const orderEditHref = (o: { id: string }) => `/admin/sales/orders/${o.id}/edit`;

export interface RowActions {
  view: boolean;
  edit: boolean;
  /** change the order status (own button) */
  updateStatus: boolean;
  /** record / change the payment status (own button) */
  updatePayment: boolean;
  /** export this one order as CSV */
  exportCsv: boolean;
  /** courier placeholder (nothing is sent anywhere yet) */
  courier: boolean;
  delete: boolean;
  restore: boolean;
}

/** Third-party: CANCELLED, or PENDING with no payment. Website: CANCELLED. (Server: orderDeleteBlocker.) */
export function deleteAllowedByState(o: ActionOrder): boolean {
  if (o.deletedAt) return false;
  if (orderKind(o) === "THIRD_PARTY") return o.status === "CANCELLED" || (o.status === "PENDING" && o.paymentStatus === "UNPAID");
  return o.status === "CANCELLED";
}

export function rowActions(o: ActionOrder, a: ActionAccess): RowActions {
  const deleted = !!o.deletedAt;
  return {
    view: a.canView,
    // a deleted order is read-only until it is restored
    edit: !deleted && a.canUpdate,
    updateStatus: !deleted && a.canChangeStatus,
    updatePayment: !deleted && (a.canRecordPayment ?? a.canUpdate),
    exportCsv: !deleted && a.canView,
    courier: !deleted && a.canView,
    delete: a.canDelete && deleteAllowedByState(o),
    restore: deleted && a.canRestore,
  };
}

// ----------------------------------------------------------------------------------------------------------------- bulk
export const BULK_STATUS_TARGETS = [
  "CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "CANCELLED", "FAILED_DELIVERY", "RETURNED", "REFUNDED",
] as const;
export type BulkStatusTarget = (typeof BULK_STATUS_TARGETS)[number];

export const BULK_STATUS_LABEL: Record<BulkStatusTarget, string> = {
  CONFIRMED: "Confirm",
  PROCESSING: "Move to Processing",
  READY_TO_SHIP: "Mark Ready to Ship",
  SHIPPED: "Mark Shipped",
  COMPLETED: "Mark Completed",
  CANCELLED: "Cancel orders",
  FAILED_DELIVERY: "Mark Failed delivery",
  RETURNED: "Mark Returned",
  REFUNDED: "Mark Refunded",
};

export const BULK_STATUS_NOTE: Record<BulkStatusTarget, string> = {
  CONFIRMED: "Confirming issues each website order's invoice and reserves stock exactly as the single-order action does.",
  PROCESSING: "Orders move to Processing.",
  READY_TO_SHIP: "Orders move from Processing to Ready to Ship.",
  SHIPPED: "Orders move from Ready to Ship to Shipped.",
  COMPLETED: "Orders move from Shipped to Completed.",
  CANCELLED: "Cancelling returns reserved stock for website orders and records the ledger entries. Third-party orders never touch website stock.",
  FAILED_DELIVERY: "Shipped orders are marked as failed delivery.",
  RETURNED: "Shipped orders are marked as returned.",
  REFUNDED: "Processing orders are refunded outright.",
};

/** Moves that need a confirmation with the red button: they cancel, return stock or money, or end an order. */
export const BULK_STATUS_DESTRUCTIVE: readonly string[] = ["CANCELLED", "FAILED_DELIVERY", "RETURNED", "REFUNDED"];

/** Permission to move an order TO the status (server: STATUS_PERMISSION; anything else needs orders.process). */
export const BULK_STATUS_PERMISSION: Record<BulkStatusTarget, string> = {
  CONFIRMED: "orders.process",
  PROCESSING: "orders.process",
  READY_TO_SHIP: "orders.process",
  SHIPPED: "orders.ship",
  COMPLETED: "orders.deliver",
  CANCELLED: "orders.cancel",
  FAILED_DELIVERY: "orders.process",
  RETURNED: "orders.return",
  REFUNDED: "orders.refund",
};

// Mirror of the server's ALLOWED_STATUS_TRANSITIONS (reopen moves excluded: they are never bulk). Used ONLY to hide a bulk
// action when none of the selected orders could take it; the server decides per order.
export const BULK_FROM: Record<BulkStatusTarget, readonly string[]> = {
  CONFIRMED: ["PENDING", "PROCESSING"],
  PROCESSING: ["PENDING", "CONFIRMED", "READY_TO_SHIP", "SHIPPED"],
  READY_TO_SHIP: ["PROCESSING"],
  SHIPPED: ["READY_TO_SHIP"],
  COMPLETED: ["SHIPPED"],
  CANCELLED: ["PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP"],
  FAILED_DELIVERY: ["SHIPPED"],
  RETURNED: ["SHIPPED"],
  REFUNDED: ["PROCESSING"],
};

export const bulkStatusApplies = (status: string | null | undefined, target: BulkStatusTarget) =>
  !!status && BULK_FROM[target].includes(status);

export interface BulkMenuState {
  /** Targets to show (hidden when no selected order can take it, or no permission). */
  statusTargets: BulkStatusTarget[];
  /** "Mark as paid" (bulk never un-pays: received money is reversed by a refund on the single order). */
  markPaid: boolean;
  edit: boolean;
  assignPlatform: boolean;
  delete: boolean;
  restore: boolean;
  exportCsv: boolean;
  courier: boolean;
}

/**
 * What the bulk menu offers for the current selection. `rows` are the selected rows (live list) or deleted rows (trash).
 * Hidden = impossible for EVERY selected order or not permitted; an action possible for only some orders is shown and the
 * server's review lists the others as skipped with a reason.
 */
export function bulkMenuState(
  rows: ActionOrder[],
  a: ActionAccess & { canExport?: boolean },
  has: (key: string) => boolean,
): BulkMenuState {
  const live = rows.filter((r) => !r.deletedAt);
  const trash = rows.filter((r) => !!r.deletedAt);
  const any = <T,>(list: T[], f: (x: T) => boolean) => list.some(f);
  const bulk = a.canBulk || has("orders.bulk_update");
  return {
    statusTargets: BULK_STATUS_TARGETS.filter(
      (t) => bulk && has(BULK_STATUS_PERMISSION[t]) && any(live, (r) => bulkStatusApplies(r.status, t)),
    ),
    markPaid: bulk && (has("orders.update") || has("orders.deliver")) && any(live, (r) => (r.paymentStatus === "UNPAID" || r.paymentStatus === "FAILED") && r.status !== "CANCELLED"),
    edit: bulk && a.canUpdate && live.length > 0,
    assignPlatform: bulk && a.canUpdate && live.length > 0,
    delete: bulk && a.canDelete && any(live, deleteAllowedByState),
    restore: bulk && a.canRestore && trash.length > 0,
    exportCsv: bulk && a.canView && live.length > 0,
    courier: bulk && live.length > 0,
  };
}

// ------------------------------------------------------------------------------------------------------------ bulk edit
export const CHANNELS = ["BIKUBUY", "FACEBOOK", "INSTAGRAM", "WHATSAPP", "TIKTOK", "WEBSITE", "OTHER"] as const;

export interface BulkEditDraft {
  sourcePlatform?: string;
  deliveryCharge?: number | null;
  discountAmount?: number | null;
  paymentMethod?: string;
  externalStatus?: string;
  externalPaymentStatus?: string;
}

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const MONEY_MAX = 9_999_999_999.99;
const validMoney = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MONEY_MAX && Math.round(v * 100) / 100 === v;

/** Only filled fields are sent. Returns the request body `changes` or the problems to show. Mirrors validateBulkEditChanges. */
export function buildBulkEditChanges(d: BulkEditDraft): { changes: Record<string, string | number>; problems: string[] } {
  const changes: Record<string, string | number> = {};
  const problems: string[] = [];
  if (d.sourcePlatform) {
    if (!(CHANNELS as readonly string[]).includes(d.sourcePlatform)) problems.push("Choose a valid platform");
    else changes.sourcePlatform = d.sourcePlatform;
  }
  for (const k of ["deliveryCharge", "discountAmount"] as const) {
    const v = d[k];
    if (v === undefined || v === null) continue;
    if (!validMoney(v)) problems.push(`${k === "deliveryCharge" ? "Delivery charge" : "Discount"} must be 0 or more, with at most 2 decimals`);
    else changes[k] = v;
  }
  const text: Array<[keyof BulkEditDraft, string, number]> = [
    ["paymentMethod", "Payment method", 40], ["externalStatus", "Source status", 60], ["externalPaymentStatus", "Source payment", 60],
  ];
  for (const [k, label, max] of text) {
    const raw = d[k] as string | undefined;
    if (raw === undefined || raw.trim() === "") continue;
    const v = clean(raw);
    if (/[\u0000-\u001f\u007f]/.test(raw.replace(/\s/g, " "))) problems.push(`${label} must be plain text`);
    else if (v.length > max) problems.push(`${label} is longer than ${max} characters`);
    else changes[k as string] = v;
  }
  if (!problems.length && Object.keys(changes).length === 0) problems.push("Fill in at least one field to change");
  return { changes, problems };
}
