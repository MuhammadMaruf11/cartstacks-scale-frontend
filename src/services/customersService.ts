import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import {
  compactParams,
  type CustomerListParams,
  type CustomerOrdersParams,
} from "@/lib/customerOrders";

export const customersService = {
  getAll: async (params?: CustomerListParams) => {
    const { data } = await clientApi.get(endpoints.customers.list, {
      params: params ? compactParams({ ...params }) : undefined,
    });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.customers.detail(id));
    return data;
  },
  // Mini Phase 00C: one page of the customer's order history (paid / due / courier included)
  getOrders: async (id: string, params?: CustomerOrdersParams) => {
    const { data } = await clientApi.get(endpoints.customers.orders(id), {
      params: params ? compactParams({ ...params }) : undefined,
    });
    return data;
  },
};
