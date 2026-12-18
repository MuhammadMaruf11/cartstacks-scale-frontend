import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const inventoryService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    lowStockOnly?: boolean;
    outOfStockOnly?: boolean;
  }) => {
    const { data } = await clientApi.get(endpoints.inventory.list, { params });
    return data;
  },
  getSummary: async () => {
    const { data } = await clientApi.get(endpoints.inventory.summary);
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.inventory.detail(id));
    return data;
  },
  getLedger: async (id: string, params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.inventory.ledger(id), { params });
    return data;
  },
  getAllLedgerEntries: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.inventory.ledgerAll, { params });
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: { lowStockThreshold?: number } }) => {
    const { data } = await clientApi.patch(endpoints.inventory.update(id), payload);
    return data;
  },
};
