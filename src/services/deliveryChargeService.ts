import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const deliveryChargeService = {
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.deliveryCharge.list, { params });
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.deliveryCharge.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.deliveryCharge.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.deliveryCharge.delete(id));
    return data;
  },
  getRules: async () => {
    const { data } = await clientApi.get(endpoints.deliveryCharge.rules);
    return data;
  },
  createRule: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.deliveryCharge.rules, payload);
    return data;
  },
  updateRule: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.deliveryCharge.ruleDetail(id), payload);
    return data;
  },
  deleteRule: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.deliveryCharge.ruleDetail(id));
    return data;
  },
};
