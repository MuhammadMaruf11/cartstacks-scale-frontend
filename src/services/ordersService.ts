import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { cleanDeleteReason } from "@/lib/orderDelete";
import type { CustomerHistorySummary, CustomerHistoryRow } from "@/lib/customerOrderHistory";

export interface AdminOrderPayload {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  items: { productId: string; productVariationId?: string; quantity: number }[];
  couponCode?: string;
  deliveryZoneId?: string;
  sourcePlatform: string;
  sourceName?: string;
  sourceUrl?: string;
  initialStatus?: "PENDING" | "CONFIRMED";
  paymentStatus?: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  paymentAmount?: number;
  // Order numbering: AUTO = generated from the shop sequence; MANUAL = external number typed by the admin.
  storeId?: string;
  orderNumberMode?: "AUTO" | "MANUAL";
  manualOrderNumber?: string;
}

// Phase 11CC pricing-edit fields (unitPrice per line, discountAmount, deliveryCharge, deliveryZoneId) are only ever
// sent by users holding orders.edit_pricing and only for values they actually changed (see lib/orderPricingEdit.ts);
// the server answers 403 to anyone else who sends them.
export interface ItemsEditPayload {
  items: { productId: string; productVariationId?: string; quantity: number; unitPrice?: number }[];
  dryRun?: boolean;
  discountAmount?: number;
  deliveryCharge?: number;
  deliveryZoneId?: string;
}

export const ordersService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    paymentStatus?: string;
    dateFrom?: string;
    dateTo?: string;
    paymentMethod?: string;
    source?: "admin" | "storefront" | "imported";
    sourcePlatform?: string;
    platform?: string;
    sku?: string; // 11EK
    sortBy?: "createdAt" | "total" | "orderNumber" | "status";
    sortOrder?: "asc" | "desc";
  }) => {
    const { data } = await clientApi.get(endpoints.orders.list, { params });
    return data;
  },
  // Phase 11EE: platforms with orders (registered + legacy source names + Bikubuy) and the identity lookup that the CSV
  // bulk update / delete phase will use to match a file row to an order.
  listPlatforms: async () => {
    const { data } = await clientApi.get(endpoints.orders.platforms);
    return data as { data: Array<{ key: string; name: string; type: string; isSystem: boolean; registered: boolean; orderCount: number }> };
  },
  lookupIdentity: async (platform: string, platformOrderId: string) => {
    const { data } = await clientApi.get(endpoints.orders.identity, { params: { platform, platformOrderId } });
    return data as { found: boolean; deleted?: boolean; order?: any };
  },
  // Phase 11ED-A: Deleted Orders (trash) list. Separate route + permission (orders.restore or orders.delete).
  listDeleted: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    source?: "admin" | "storefront" | "imported";
    sortBy?: "createdAt" | "total" | "orderNumber" | "status";
    sortOrder?: "asc" | "desc";
  }) => {
    const { data } = await clientApi.get(endpoints.orders.deleted, { params });
    return data;
  },
  // ---- Admin manual order creation -------------------------------------
  // Only identifiers and quantities are sent. Prices, discounts, delivery
  // charge and totals are NEVER sent — the server computes them.
  adminPreview: async (payload: AdminOrderPayload) => {
    const { data } = await clientApi.post(endpoints.orders.adminPreview, payload);
    return data;
  },
  adminCreate: async (payload: AdminOrderPayload) => {
    const { data } = await clientApi.post(endpoints.orders.adminCreate, payload);
    return data;
  },
  adminSearchProducts: async (search?: string) => {
    const { data } = await clientApi.get(endpoints.orders.adminProducts, {
      params: { search: search || undefined },
    });
    return data;
  },
  // Item edit (PENDING website/manual orders). Only ids + quantities are sent; the server prices and recalculates.
  // dryRun=true returns the recalculated figures without saving.
  updateItems: async (
    id: string,
    payload: ItemsEditPayload,
  ) => {
    const { data } = await clientApi.patch(endpoints.orders.updateItems(id), payload);
    return data;
  },
  getEvents: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.events(id));
    return data;
  },
  getAuditTrail: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.auditTrail(id));
    return data;
  },
  searchAudit: async (params: Record<string, string | number | undefined>) => {
    const { data } = await clientApi.get(endpoints.orders.auditSearch, { params });
    return data;
  },
  getHistory: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.history(id));
    return data;
  },
  // Mini Phase 05: customer order history. Anchored on an order id; the server resolves the customer (account / phone).
  getCustomerSummary: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.customerSummary(id));
    return data as CustomerHistorySummary;
  },
  getCustomerOrders: async (id: string, params: Record<string, string | number>) => {
    const { data } = await clientApi.get(endpoints.orders.customerOrders(id), { params });
    return data as {
      data: CustomerHistoryRow[];
      meta: { total: number; page: number; limit: number; totalPages: number };
      summary: CustomerHistorySummary;
    };
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.detail(id));
    return data;
  },
  create: async (payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    shippingAddress: string;
    // Mini Phase 12: structured Bangladesh address (ids). Validated server-side; optional for older callers.
    address?: { divisionId: string; districtId: string; thanaId: string; line?: string };
    items: { productId: string; productVariationId?: string; quantity: number }[];
    couponCode?: string;
    deliveryZoneId?: string;
    deliveryCharge?: number;
    paymentGateway?: string;
    // Same value on every retry of one checkout attempt: the server returns the original order instead of a duplicate.
    idempotencyKey?: string;
    // Opaque consented first-party key; the server resolves and validates the persisted session.
    analyticsSessionKey?: string;
  }) => {
    const { data } = await clientApi.post(endpoints.orders.create, payload);
    return data;
  },
  updateStatus: async ({ id, status }: { id: string; status: string }) => {
    const { data } = await clientApi.patch(endpoints.orders.updateStatus(id), { status });
    return data;
  },
  getProcessingOverrideState: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.overrideProcessing(id));
    return data;
  },
  overrideToProcessing: async (id: string) => {
    const { data } = await clientApi.post(endpoints.orders.overrideProcessing(id));
    return data;
  },
  updatePaymentStatus: async ({ id, status }: { id: string; status: string }) => {
    const { data } = await clientApi.patch(endpoints.orders.updatePaymentStatus(id), { status });
    return data;
  },
  updatePaymentMethod: async ({ id, paymentMethod }: { id: string; paymentMethod: string }) => {
    const { data } = await clientApi.patch(endpoints.orders.updatePaymentMethod(id), { paymentMethod });
    return data;
  },
  // Soft-delete a cancelled order. The optional reason (<= 500 chars) is recorded on the order and in its history;
  // when blank, no body is sent at all (same request as before).
  delete: async (id: string, reason?: string) => {
    const clean = cleanDeleteReason(reason);
    const { data } = await clientApi.delete(endpoints.orders.delete(id), clean ? { data: { reason: clean } } : undefined);
    return data;
  },
  // Restore a soft-deleted order (needs orders.restore; the server enforces it).
  restore: async (id: string) => {
    const { data } = await clientApi.post(endpoints.orders.restore(id));
    return data;
  },
  // GUEST ORDER TRACKING FIX (see latest audit, item 6) — public, no auth
  // required; the backend only returns anything when both values match the
  // same order (see OrdersService.trackOrder).
  track: async (payload: { orderNumber: string; phone: string }) => {
    const { data } = await clientApi.post(endpoints.orders.track, payload);
    return data;
  },
  // ---- Third-party bulk import (CSV) ------------------------------------
  // 11DC: authenticated download of the order import template / sample CSV (saved through a temporary link).
  downloadImportFile: async (kind: "template" | "sample") => {
    const fallback = kind === "template" ? "cartstacks-scale-orders-template.csv" : "cartstacks-scale-orders-sample.csv";
    const res = await clientApi.get(endpoints.orders.imports[kind], { responseType: "blob" });
    const cd = String(res.headers["content-disposition"] ?? "");
    const name = /filename="?([^";]+)"?/.exec(cd)?.[1] ?? fallback;
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  importAdapters: async () => {
    const { data } = await clientApi.get(endpoints.orders.imports.adapters);
    return data;
  },
  importPreview: async (payload: { file: File; adapter: string; sourceName?: string }) => {
    const form = new FormData();
    form.append("adapter", payload.adapter);
    if (payload.sourceName) form.append("sourceName", payload.sourceName);
    form.append("file", payload.file);
    const { data } = await clientApi.post(endpoints.orders.imports.preview, form);
    return data;
  },
  importList: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.orders.imports.list, { params });
    return data;
  },
  importDetail: async (id: string) => {
    const { data } = await clientApi.get(endpoints.orders.imports.detail(id));
    return data;
  },
  importRows: async (id: string, params?: { status?: string; page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.orders.imports.rows(id), { params });
    return data;
  },
  importConfirm: async (id: string) => {
    const { data } = await clientApi.post(endpoints.orders.imports.confirm(id));
    return data;
  },
  importRetry: async (id: string) => {
    const { data } = await clientApi.post(endpoints.orders.imports.retry(id));
    return data;
  },
  importDiscard: async (id: string) => {
    const { data } = await clientApi.post(endpoints.orders.imports.discard(id));
    return data;
  },
};
