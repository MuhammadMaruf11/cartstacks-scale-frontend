import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const settingsService = {
  getByKey: async (key: string, signal?: AbortSignal) => {
    const { data } = await clientApi.get(endpoints.settings.getByKey(key), { signal });
    return data;
  },
  getPublicByKey: async (key: string, signal?: AbortSignal, timeout?: number) => {
    const { data } = await clientApi.get(endpoints.settings.getPublicByKey(key), { signal, timeout });
    return data;
  },
  upsert: async (payload: { key: string; value: Record<string, unknown> }) => {
    const { data } = await clientApi.post(endpoints.settings.upsert, payload);
    return data;
  },
};
