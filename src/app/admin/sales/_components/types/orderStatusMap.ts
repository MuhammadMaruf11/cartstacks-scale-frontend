// Maps between the backend's UPPER_SNAKE OrderStatus enum and the
// lowercase-hyphenated labels this admin UI was originally built around.
export const STATUS_TO_LABEL: Record<string, string> = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  PROCESSING: "processing",
  READY_TO_SHIP: "ready-to-ship",
  SHIPPED: "shipped",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  RETURNED: "returned",
  REFUNDED: "refunded",
  FAILED_DELIVERY: "failed-delivery",
};

export const LABEL_TO_STATUS: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_TO_LABEL).map(([k, v]) => [v, k]),
);

export const STATUS_TAG_COLOR: Record<string, string> = {
  pending: "orange",
  confirmed: "cyan",
  processing: "blue",
  "ready-to-ship": "processing",
  shipped: "geekblue",
  completed: "green",
  cancelled: "red",
  returned: "volcano",
  refunded: "purple",
  "failed-delivery": "magenta",
};

// Human-readable text for a status slug, for places that otherwise just
// uppercase the slug directly (e.g. the status-change dropdown/Tag on the
// order detail page). Only "completed" needs an override: the business
// wants every customer/admin-facing place to say "Delivered" instead of
// "Completed", but changing the underlying OrderStatus enum value or the
// URL slug would require an unnecessary migration and could break existing
// links/filters/history — so this renames the label only, wherever it's
// displayed, leaving the database/API value (COMPLETED) untouched.
const STATUS_DISPLAY_OVERRIDES: Record<string, string> = {
  completed: "DELIVERED",
};

export function getStatusDisplayLabel(slug: string): string {
  return (
    STATUS_DISPLAY_OVERRIDES[slug] ?? slug.replace(/-/g, " ").toUpperCase()
  );
}

// UI convenience mirror of the backend's ALLOWED_TRANSITIONS (orders.service.ts)
// so the status pickers only offer moves the server will accept. The server
// remains the only authority — it re-validates every transition (and the
// per-status permission) regardless of what this table says.
export const ALLOWED_NEXT_STATUS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "PROCESSING", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "PENDING", "CANCELLED"],
  PROCESSING: ["READY_TO_SHIP", "CONFIRMED", "CANCELLED", "REFUNDED"],
  READY_TO_SHIP: ["SHIPPED", "PROCESSING", "CANCELLED"],
  SHIPPED: ["COMPLETED", "PROCESSING", "RETURNED", "FAILED_DELIVERY"],
  COMPLETED: ["PROCESSING"],
  RETURNED: ["PROCESSING"],
  REFUNDED: ["PROCESSING"],
  FAILED_DELIVERY: ["PROCESSING"],
  CANCELLED: ["PENDING"],
};

// Statuses from which an invoice exists / may be issued (mirrors the backend's
// INVOICE_ISSUE_STATUSES). PENDING never has one.
export const INVOICE_ISSUE_STATUSES = [
  "CONFIRMED",
  "PROCESSING",
  "READY_TO_SHIP",
  "SHIPPED",
  "COMPLETED",
  "RETURNED",
  "REFUNDED",
  "FAILED_DELIVERY",
];

// Statuses that put the units back into stock (shown as a note in the UI).
export const RESTOCKING_STATUSES = ["CANCELLED", "RETURNED", "FAILED_DELIVERY"];

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  REFUNDED: "Refunded",
  FAILED: "Failed",
};

export const PAYMENT_TAG_COLOR: Record<string, string> = {
  UNPAID: "red",
  PARTIALLY_PAID: "orange",
  PAID: "green",
  REFUNDED: "purple",
  FAILED: "volcano",
};
