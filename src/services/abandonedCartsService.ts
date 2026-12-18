import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// The API wraps every success in { success, data }.
const unwrap = <T,>(res: { data?: { data?: unknown } }): T => ((res.data as { data?: unknown })?.data ?? res.data) as T;

export interface AbandonedCartFilters {
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  customer?: string;
  emailSent?: "yes" | "no";
  recovered?: "yes" | "no";
}

export interface AbandonedCartSettings {
  enabled: boolean;
  inactivityMinutes: number;
  firstEmailDelayMinutes: number;
  maxEmails: number;
  followUpIntervalMinutes: number;
  tokenExpiryDays: number;
}

export const abandonedCartsService = {
  stats: async (p: { dateFrom?: string; dateTo?: string }) => unwrap<any>(await clientApi.get(endpoints.abandonedCarts.stats, { params: p })),
  list: async (p: AbandonedCartFilters) => unwrap<{ data: any[]; meta: { total: number; page: number; limit: number; totalPages: number } }>(await clientApi.get(endpoints.abandonedCarts.list, { params: p })),
  detail: async (id: string) => unwrap<any>(await clientApi.get(endpoints.abandonedCarts.detail(id))),
  getSettings: async () => unwrap<AbandonedCartSettings>(await clientApi.get(endpoints.abandonedCarts.settings)),
  saveSettings: async (v: Partial<AbandonedCartSettings>) => unwrap<AbandonedCartSettings>(await clientApi.put(endpoints.abandonedCarts.settings, v)),
  send: async (id: string) => unwrap<any>(await clientApi.post(endpoints.abandonedCarts.send(id))),
  disable: async (id: string) => unwrap<any>(await clientApi.post(endpoints.abandonedCarts.disable(id))),
  retryEmail: async (emailId: string) => unwrap<any>(await clientApi.post(endpoints.abandonedCarts.retryEmail(emailId))),
};
