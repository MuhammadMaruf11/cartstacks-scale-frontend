import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export interface CouponListParams {
  page?: number;
  limit?: number;
  source?: "generated" | "manual";
  status?: "ACTIVE" | "USED" | "EXPIRED" | "UPCOMING" | "INACTIVE";
  search?: string;
}

export const couponService = {
  getAll: async (params?: CouponListParams) => {
    const { data } = await clientApi.get(endpoints.coupons.list, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.coupons.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.coupons.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.coupons.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.coupons.delete(id));
    return data;
  },
};
