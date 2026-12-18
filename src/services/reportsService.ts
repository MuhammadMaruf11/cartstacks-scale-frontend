import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const reportsService = {
  getSales: async (params?: { from?: string; to?: string }) => {
    const { data } = await clientApi.get(endpoints.reports.sales, { params });
    return data;
  },
  getOrders: async () => {
    const { data } = await clientApi.get(endpoints.reports.orders);
    return data;
  },
  getProducts: async () => {
    const { data } = await clientApi.get(endpoints.reports.products);
    return data;
  },
  getInventory: async () => {
    const { data } = await clientApi.get(endpoints.reports.inventory);
    return data;
  },
  getCustomers: async (params?: { from?: string; to?: string }) => {
    const { data } = await clientApi.get(endpoints.reports.customers, { params });
    return data;
  },
  getPurchases: async (params?: { from?: string; to?: string }) => {
    const { data } = await clientApi.get(endpoints.reports.purchases, { params });
    return data;
  },
};
