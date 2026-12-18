import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const flashSaleService = {
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.flashSale.list, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.flashSale.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.flashSale.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.flashSale.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.flashSale.delete(id));
    return data;
  },
};
