import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const categoryBannersService = {
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.categoryBanners.list, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.categoryBanners.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.categoryBanners.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.categoryBanners.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.categoryBanners.delete(id));
    return data;
  },
};
