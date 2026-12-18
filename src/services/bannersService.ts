import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const bannersService = {
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.banners.list, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.banners.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.banners.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.banners.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.banners.delete(id));
    return data;
  },
};
