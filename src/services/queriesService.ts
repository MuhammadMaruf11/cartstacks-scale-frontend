/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const queriesService = {
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.queries.list, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.queries.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.queries.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(
      endpoints.queries.update(id),
      payload,
    );
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.queries.delete(id));
    return data;
  },
};
