// Mini Phase 05 - Customer Order History. PURE (no React / no imports) so it can be unit-tested with plain node.
// The server decides WHO the customer is (registered account or canonical phone, never the name) and which orders are visible;
// this file only shapes what the screen shows and the URL / request parameters.

export interface CustomerHistorySummary {
  anchorOrderId: string;
  customer: { name: string; phone: string; registered: boolean };
  /** how the customer was recognised from the order the history was opened from */
  identity: { basis: "ACCOUNT_AND_PHONE" | "ACCOUNT" | "PHONE" | "NONE"; phoneUsable: boolean };
  totals: {
    orders: number;
    delivered: number;
    failedDelivery: number;
    cancelled: number;
    returned: number;
    refunded: number;
    inProgress: number;
  };
  /** true = the customer has more orders than the detail list can browse. The totals above stay EXACT (database aggregate). */
  truncated: boolean;
  /** how many of the most recent orders the detail list can browse (server cap) */
  historyLimit?: number;
}

export type MatchedBy = "ACCOUNT" | "PHONE" | "ACCOUNT_AND_PHONE" | "THIS_ORDER_ONLY";

export interface CustomerHistoryFilters {
  search: string;
  status?: string; // backend enum value, e.g. COMPLETED / FAILED_DELIVERY
  paymentStatus?: string;
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string;
  match?: "account" | "phone";
  sortBy: "createdAt" | "total" | "orderNumber" | "status";
  sortOrder: "asc" | "desc";
}

export const HISTORY_PAGE_SIZES = [10, 20, 50, 100] as const;
export const HISTORY_DEFAULT_PAGE_SIZE = 10;

export const EMPTY_HISTORY_FILTERS: CustomerHistoryFilters = { search: "", sortBy: "createdAt", sortOrder: "desc" };

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "CANCELLED", "RETURNED", "REFUNDED", "FAILED_DELIVERY"];
const PAYMENT_STATUSES = ["UNPAID", "PAID", "PARTIALLY_PAID", "REFUNDED", "FAILED"];
const SORT_KEYS = ["createdAt", "total", "orderNumber", "status"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Where "N Orders" on the Order Details page leads. The history is anchored on the order, never on a phone number in the URL. */
export const customerOrdersHref = (orderId: string) => `/admin/sales/orders/${encodeURIComponent(orderId)}/customer-orders`;

/** "1 Order" / "4 Orders" - the label of the link in Customer Information. */
export function orderCountLabel(n: number): string {
  const count = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return `${count} ${count === 1 ? "Order" : "Orders"}`;
}

/** Delivered / Failed Delivery are the two outcomes the screen highlights. COMPLETED is displayed as "Delivered" everywhere. */
export function deliveryOutcome(status: string | null | undefined): "DELIVERED" | "FAILED_DELIVERY" | null {
  return status === "COMPLETED" ? "DELIVERED" : status === "FAILED_DELIVERY" ? "FAILED_DELIVERY" : null;
}

/** Parcel-return progress of a Failed Delivery order (separate from the order status). Null when there is nothing to say. */
export function failedDeliveryNote(status: string | null | undefined, failedDeliveryStatus: string | null | undefined): string | null {
  if (status !== "FAILED_DELIVERY") return null;
  if (failedDeliveryStatus === "RECEIVED") return "Parcel received back";
  if (failedDeliveryStatus === "PENDING") return "Parcel return pending";
  return null;
}

export function matchedByLabel(m: MatchedBy | string | null | undefined): string {
  switch (m) {
    case "ACCOUNT_AND_PHONE": return "Account + phone";
    case "ACCOUNT": return "Account";
    case "PHONE": return "Phone";
    case "THIS_ORDER_ONLY": return "This order";
    default: return "—";
  }
}

/** One sentence explaining how the customer was recognised (shown under the title). Never mentions the name: it is not used. */
export function identityExplanation(identity: CustomerHistorySummary["identity"] | undefined): string {
  switch (identity?.basis) {
    case "ACCOUNT_AND_PHONE": return "Orders are matched by the customer's registered account and by phone number.";
    case "ACCOUNT": return "Orders are matched by the customer's registered account. This order's phone number cannot be used for matching.";
    case "PHONE": return "Guest customer: orders are matched by phone number (any way of writing the same number).";
    case "NONE": return "This order has no registered account and no usable phone number, so no other orders can be matched to it.";
    default: return "";
  }
}

/** Request parameters: empty values are dropped, page size is bounded. Mirrors what the server accepts. */
export function buildHistoryParams(f: CustomerHistoryFilters, page: number, pageSize: number) {
  const out: Record<string, string | number> = {
    page: Math.max(1, Math.floor(page) || 1),
    limit: (HISTORY_PAGE_SIZES as readonly number[]).includes(pageSize) ? pageSize : HISTORY_DEFAULT_PAGE_SIZE,
    sortBy: f.sortBy,
    sortOrder: f.sortOrder,
  };
  if (f.search.trim()) out.search = f.search.trim();
  if (f.status) out.status = f.status;
  if (f.paymentStatus) out.paymentStatus = f.paymentStatus;
  if (f.dateFrom) out.dateFrom = f.dateFrom;
  if (f.dateTo) out.dateTo = f.dateTo;
  if (f.match) out.match = f.match;
  return out;
}

type Raw = string | string[] | null | undefined;
const one = (v: Raw) => (Array.isArray(v) ? v[0] : v) ?? undefined;

/** Filters + page from the page URL (so a filtered history can be bookmarked / survives Back from an order). Anything invalid is ignored. */
export function parseHistoryQuery(get: (key: string) => Raw): { filters: CustomerHistoryFilters; page: number; pageSize: number } {
  const status = one(get("status"));
  const paymentStatus = one(get("paymentStatus"));
  const dateFrom = one(get("dateFrom"));
  const dateTo = one(get("dateTo"));
  const match = one(get("match"));
  const sortBy = one(get("sortBy"));
  const pageNum = Math.floor(Number(one(get("page"))));
  const sizeNum = Math.floor(Number(one(get("pageSize"))));
  return {
    filters: {
      search: (one(get("search")) ?? "").slice(0, 100),
      status: status && STATUSES.includes(status) ? status : undefined,
      paymentStatus: paymentStatus && PAYMENT_STATUSES.includes(paymentStatus) ? paymentStatus : undefined,
      dateFrom: dateFrom && DATE_RE.test(dateFrom) ? dateFrom : undefined,
      dateTo: dateTo && DATE_RE.test(dateTo) ? dateTo : undefined,
      match: match === "account" || match === "phone" ? match : undefined,
      sortBy: sortBy && SORT_KEYS.includes(sortBy) ? (sortBy as CustomerHistoryFilters["sortBy"]) : "createdAt",
      sortOrder: one(get("sortOrder")) === "asc" ? "asc" : "desc",
    },
    page: Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1,
    pageSize: (HISTORY_PAGE_SIZES as readonly number[]).includes(sizeNum) ? sizeNum : HISTORY_DEFAULT_PAGE_SIZE,
  };
}

/** The inverse: only non-default values are written, so the plain history URL stays clean. */
export function historyQueryString(f: CustomerHistoryFilters, page: number, pageSize: number): string {
  const q = new URLSearchParams();
  if (f.search.trim()) q.set("search", f.search.trim());
  if (f.status) q.set("status", f.status);
  if (f.paymentStatus) q.set("paymentStatus", f.paymentStatus);
  if (f.dateFrom) q.set("dateFrom", f.dateFrom);
  if (f.dateTo) q.set("dateTo", f.dateTo);
  if (f.match) q.set("match", f.match);
  if (f.sortBy !== "createdAt") q.set("sortBy", f.sortBy);
  if (f.sortOrder !== "desc") q.set("sortOrder", f.sortOrder);
  if (page > 1) q.set("page", String(page));
  if (pageSize !== HISTORY_DEFAULT_PAGE_SIZE) q.set("pageSize", String(pageSize));
  return q.toString();
}

/** True when any list filter is set (drives the "Reset filters" button and the empty-state wording). */
export function hasActiveFilters(f: CustomerHistoryFilters): boolean {
  return !!(f.search.trim() || f.status || f.paymentStatus || f.dateFrom || f.dateTo || f.match);
}

/** One row of the history table (what GET /orders/:id/customer-orders returns per order). */
export interface CustomerHistoryRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  total: number;
  status: string;
  paymentStatus: string;
  failedDeliveryStatus?: string | null;
  customerName: string;
  customerPhone: string;
  itemsCount?: number;
  identity?: { platformName?: string } | null;
  importSource?: string | null;
  sourceName?: string | null;
  matchedBy: MatchedBy;
  isCurrentOrder: boolean;
  /** false = this order was placed with a different phone number than the order the history was opened from */
  samePhoneAsCurrent: boolean;
}

/** Shown next to the exact count when the detailed list is capped. Null when the whole history is browsable. */
export function truncationNote(s: Pick<CustomerHistorySummary, "truncated" | "historyLimit" | "totals"> | undefined): string | null {
  if (!s?.truncated) return null;
  const limit = s.historyLimit ?? 5000;
  return `Detailed list shows the latest ${limit.toLocaleString("en-US")} of ${s.totals.orders.toLocaleString("en-US")} orders`;
}
