import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import type { AdminOrderPayload, ItemsEditPayload } from "@/services/ordersService";
import type { BulkResponse, OrderListFilters } from "@/lib/orderCrud";
import { buildOrderListParams, unwrapEnvelope, type OrderListPage, type OrderRecord } from "@/lib/orderCrud";

// PHASE 11EB-F - kind-specific order CRUD. Responses are returned UNWRAPPED (the backend envelope
// `{ success, data }` is removed once, here), so a screen reads `order.status`, not `res.data.data.status`.
// One axios client (clientApi: auth, refresh, error interceptors) is reused;
// nothing is re-implemented here. Status and payment-status changes keep using ordersService (the legacy routes are
// shared between the two kinds on purpose - one state machine), so those workflows are untouched.

export const websiteOrdersService = {
  list: async (filters: OrderListFilters): Promise<OrderListPage> => {
    const { data } = await clientApi.get(endpoints.orders.website.list, { params: buildOrderListParams("WEBSITE", filters) });
    return unwrapEnvelope(data);
  },
  getById: async (id: string): Promise<OrderRecord> => {
    const { data } = await clientApi.get(endpoints.orders.website.detail(id));
    return unwrapEnvelope(data);
  },
  // Same body as the admin manual-order screen (AdminCreateOrderDto): ids and quantities only, the server prices.
  create: async (payload: AdminOrderPayload): Promise<OrderRecord> => {
    const { data } = await clientApi.post(endpoints.orders.website.create, payload);
    return unwrapEnvelope(data);
  },
  // Customer / address details only (UpdateWebsiteOrderDto). Items, status and payment have their own routes.
  update: async (id: string, body: Record<string, unknown>): Promise<OrderRecord> => {
    const { data } = await clientApi.patch(endpoints.orders.website.update(id), body);
    return unwrapEnvelope(data);
  },
  // Items of a PENDING order. dryRun=true returns the recalculated figures without saving.
  updateItems: async (id: string, payload: ItemsEditPayload): Promise<OrderRecord> => {
    const { data } = await clientApi.patch(endpoints.orders.website.updateItems(id), payload);
    return unwrapEnvelope(data);
  },
};

export const thirdPartyOrdersService = {
  list: async (filters: OrderListFilters): Promise<OrderListPage> => {
    const { data } = await clientApi.get(endpoints.orders.thirdParty.list, { params: buildOrderListParams("THIRD_PARTY", filters) });
    return unwrapEnvelope(data);
  },
  getById: async (id: string): Promise<OrderRecord> => {
    const { data } = await clientApi.get(endpoints.orders.thirdParty.detail(id));
    return unwrapEnvelope(data);
  },
  create: async (body: Record<string, unknown>): Promise<OrderRecord> => {
    const { data } = await clientApi.post(endpoints.orders.thirdParty.create, body);
    return unwrapEnvelope(data);
  },
  // 200 with a per-order result list (CREATED / DUPLICATE / INVALID / FAILED); only a malformed request is a 4xx.
  createBulk: async (orders: Array<Record<string, unknown>>): Promise<BulkResponse> => {
    const { data } = await clientApi.post(endpoints.orders.thirdParty.bulk, { orders });
    return unwrapEnvelope<BulkResponse>(data);
  },
  // `body` is built by buildThirdPartyPatch(): changed fields only, plus expectedUpdatedAt.
  update: async (id: string, body: Record<string, unknown>): Promise<OrderRecord> => {
    const { data } = await clientApi.patch(endpoints.orders.thirdParty.update(id), body);
    return unwrapEnvelope(data);
  },
};
