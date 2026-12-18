import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const policiesService = {
  getAll: async () => {
    const { data } = await clientApi.get(endpoints.policies.list);
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.policies.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.policies.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.policies.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.policies.delete(id));
    return data;
  },
};
