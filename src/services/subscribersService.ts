import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const subscribersService = {
  getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
    const { data } = await clientApi.get(endpoints.subscribers.list, { params });
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.subscribers.delete(id));
    return data;
  },
};
