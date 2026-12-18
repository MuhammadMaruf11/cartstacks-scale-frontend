// Display helpers only — every figure shown is computed by the server.
const NF = new Intl.NumberFormat("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const bdt = (v: number | string | null | undefined) => `৳${NF.format(Number(v ?? 0))}`;

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  READY_TO_SHIP: "Ready to ship",
  SHIPPED: "Shipped",
  COMPLETED: "Delivered",
  CANCELLED: "Cancelled",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
  FAILED_DELIVERY: "Failed delivery",
};

export const CATEGORY_LABEL = (c: string) =>
  c.toLowerCase().replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

export const SOURCE_LABEL: Record<string, string> = {
  ADMIN_PAYMENTS: "Payments screen",
  ADMIN_ORDER_STATUS: "Order payment status",
  ORDER_CREATE: "Order placed",
};
