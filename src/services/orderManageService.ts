/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// PHASE 11EK - the one create / edit of every order (Website and third-party). Responses are returned unwrapped.
const unwrap = <T,>(d: any): T => (d?.data ?? d) as T;

export interface ManagedOrderResult {
  id: string;
  orderNumber: string;
  manage?: { kind: "WEBSITE" | "THIRD_PARTY"; warnings?: string[]; changed?: string[]; generatedPlatformOrderId?: string | null };
  [k: string]: unknown;
}

export const orderManageService = {
  create: async (body: Record<string, unknown>) => unwrap<ManagedOrderResult>((await clientApi.post(endpoints.orders.manage.create, body)).data),
  update: async (id: string, body: Record<string, unknown>) => unwrap<ManagedOrderResult>((await clientApi.patch(endpoints.orders.manage.update(id), body)).data),
  getById: async (id: string) => unwrap<any>((await clientApi.get(endpoints.orders.detail(id))).data),
};
