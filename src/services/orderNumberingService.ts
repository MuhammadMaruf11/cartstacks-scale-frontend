import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export interface ShopNumbering {
  storeId: string;
  name: string;
  isActive: boolean;
  configured: boolean;
  prefix: string;
  separator: string;
  padding: number;
  nextValue: number;
  nextNumber: string;
}

export interface NumberingOverview {
  global: { prefix: string; padding: number; nextValue: number; nextNumber: string; note: string };
  shops: ShopNumbering[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const unwrap = <T,>(res: any): T => (res?.data?.data ?? res?.data) as T;

export const orderNumberingService = {
  overview: async () => unwrap<NumberingOverview>(await clientApi.get(endpoints.orderNumbering.overview)),
  updateShop: async (
    storeId: string,
    body: { prefix?: string; separator?: string; padding?: number; nextValue?: number },
  ) => unwrap<ShopNumbering>(await clientApi.patch(endpoints.orderNumbering.shop(storeId), body)),
  suggest: async (storeId?: string) =>
    unwrap<{ scope: "SHOP" | "GLOBAL"; suggestion: string }>(
      await clientApi.get(endpoints.orderNumbering.suggest, { params: storeId ? { storeId } : undefined }),
    ),
  check: async (value: string) =>
    unwrap<{ valid: boolean; available: boolean; message: string }>(
      await clientApi.get(endpoints.orderNumbering.check, { params: { value } }),
    ),
};
