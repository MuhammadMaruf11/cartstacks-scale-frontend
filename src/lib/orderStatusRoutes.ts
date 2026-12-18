// PHASE 11EK - the per-status order pages are no longer in the sidebar: every status is a filter of All Orders.
// The old URLs keep working: each one redirects to All Orders with that status pre-selected. PURE (no React), unit-tested.

export const ALL_ORDERS_PATH = "/admin/sales/orders";

/** Old route segment (/admin/sales/orders/<segment>) -> backend OrderStatus the All Orders filter understands. */
export const LEGACY_STATUS_SEGMENTS: Record<string, string> = {
  pending: "PENDING",
  confirmed: "CONFIRMED",
  processing: "PROCESSING",
  "ready-to-ship": "READY_TO_SHIP",
  shipped: "SHIPPED",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
  "failed-delivery": "FAILED_DELIVERY",
  returns: "RETURNED",
  refunds: "REFUNDED",
};

export const ORDER_STATUS_FILTER_VALUES = [
  "PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "CANCELLED", "RETURNED", "REFUNDED", "FAILED_DELIVERY",
] as const;

/** Only a real status survives into the filter: anything else in ?status= is ignored (shows every order). */
export function parseStatusParam(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v && (ORDER_STATUS_FILTER_VALUES as readonly string[]).includes(v) ? v : undefined;
}

/** Where an old per-status URL now goes. Unknown segment -> plain All Orders. */
export function legacyStatusRedirect(segment: string): string {
  // own keys only: a segment like "__proto__" or "constructor" must not resolve to an inherited property
  const status = Object.prototype.hasOwnProperty.call(LEGACY_STATUS_SEGMENTS, segment) ? LEGACY_STATUS_SEGMENTS[segment] : undefined;
  return status ? `${ALL_ORDERS_PATH}?status=${status}` : ALL_ORDERS_PATH;
}
