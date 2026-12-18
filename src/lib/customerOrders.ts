// MINI PHASE 00C - small pure helpers for the admin Customers list / Order History (no React, no antd: unit-testable under node).

export type CustomerListSort = "createdAt" | "name" | "orderCount";

export interface CustomerListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: CustomerListSort;
  sortOrder?: "asc" | "desc";
  hasOrders?: "true" | "false";
}

export interface CustomerOrdersParams {
  page?: number;
  limit?: number;
  status?: string;
  paymentStatus?: string;
}

/** "Rahim Uddin" -> "RU"; used when the customer has no profile image (shown when users.image is empty). */
export function customerInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = Array.from(parts[0])[0] ?? "";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** Safe avatar source: an absolute http(s) URL or a same-site path. Anything else (javascript:, data:, protocol-relative, junk) -> undefined, so the initials avatar shows. */
export function customerAvatarSrc(image?: string | null): string | undefined {
  const v = typeof image === "string" ? image.trim() : "";
  if (!v || v.length > 2048) return undefined;
  if (/^https?:\/\/[^\s]+$/i.test(v)) return v;
  return v.startsWith("/") && !v.startsWith("//") && !/\s/.test(v) ? v : undefined;
}

/** One place that turns a customer record (list row or detail) into display values, so the list and the details page always agree. */
export function customerIdentity(c?: { name?: string | null; email?: string | null; phone?: string | null; image?: string | null } | null) {
  const clean = (v?: string | null) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const name = clean(c?.name);
  return {
    name: name ?? "Unnamed customer",
    initials: customerInitials(name),
    avatarSrc: customerAvatarSrc(c?.image),
    phone: clean(c?.phone),
    email: clean(c?.email),
  };
}

/** antd Table sorter -> backend sort params. Anything unknown falls back to the default (newest customers first). */
export function sortParamsFromTable(field?: string, order?: "ascend" | "descend" | null): Pick<CustomerListParams, "sortBy" | "sortOrder"> {
  if (!order || (field !== "orderCount" && field !== "name" && field !== "createdAt")) return {};
  return { sortBy: field, sortOrder: order === "ascend" ? "asc" : "desc" };
}

/** Where a click on the order count goes: the customer's Order History section. */
export function customerOrdersHref(customerId: string): string {
  return `/admin/customers/${encodeURIComponent(customerId)}#orders`;
}

/** Where a click on a history row goes: the existing Order Details page. */
export function orderDetailsHref(orderId: string): string {
  return `/admin/sales/orders/${encodeURIComponent(orderId)}`;
}

export function formatTaka(v: unknown): string {
  const n = Number(v ?? 0);
  return `৳${(Number.isFinite(n) ? n : 0).toLocaleString("en-BD")}`;
}

export interface CourierInfo {
  name: string | null;
  consignmentId: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  status: string | null;
}

/** One-line courier text for the table: "Pathao · T123 · In transit"; "-" when the order has no courier data. */
export function courierLabel(c: CourierInfo | null | undefined): string {
  if (!c) return "-";
  const parts = [c.name, c.trackingNumber || c.consignmentId, c.status].filter((x): x is string => !!x);
  return parts.length ? parts.join(" · ") : "-";
}

/** Drops empty values so they are not sent as "?status=". */
export function compactParams<T extends Record<string, unknown>>(p: T): Partial<T> {
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== "")) as Partial<T>;
}
