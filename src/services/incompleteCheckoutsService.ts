import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import type { TrackPayload } from "@/lib/incompleteCheckout";

// The API wraps every success in { success, data }.
const unwrap = <T,>(res: { data?: { data?: unknown } }): T => ((res.data as { data?: unknown })?.data ?? res.data) as T;

export interface IncompleteCheckoutFilters {
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  state?: string;
  stage?: string;
  search?: string;
}

export interface IncompleteCheckoutSettings {
  enabled: boolean;
  inactivityMinutes: number;
  firstEmailDelayMinutes: number;
  maxEmails: number;
  cooldownMinutes: number;
  attemptExpiryHours: number;
  tokenExpiryDays: number;
}

export const incompleteCheckoutsService = {
  stats: async (p: { dateFrom?: string; dateTo?: string }) => unwrap<any>(await clientApi.get(endpoints.incompleteCheckouts.stats, { params: p })),
  list: async (p: IncompleteCheckoutFilters) => unwrap<{ data: any[]; meta: { total: number; page: number; limit: number; totalPages: number } }>(await clientApi.get(endpoints.incompleteCheckouts.list, { params: p })),
  detail: async (id: string) => unwrap<any>(await clientApi.get(endpoints.incompleteCheckouts.detail(id))),
  getSettings: async () => unwrap<IncompleteCheckoutSettings>(await clientApi.get(endpoints.incompleteCheckouts.settings)),
  saveSettings: async (v: Partial<IncompleteCheckoutSettings>) => unwrap<IncompleteCheckoutSettings>(await clientApi.put(endpoints.incompleteCheckouts.settings, v)),
  send: async (id: string) => unwrap<any>(await clientApi.post(endpoints.incompleteCheckouts.send(id))),
  disable: async (id: string) => unwrap<any>(await clientApi.post(endpoints.incompleteCheckouts.disable(id))),
  retryEmail: async (emailId: string) => unwrap<any>(await clientApi.post(endpoints.incompleteCheckouts.retryEmail(emailId))),
};

// Storefront (public) calls. Tracking is fire-and-forget: a failure must never disturb checkout.
export const checkoutRecoveryService = {
  track: async (p: TrackPayload) => unwrap<{ tracked: boolean; reason?: string }>(await clientApi.post(endpoints.checkoutRecovery.track, p)),
  peek: async (token: string) => unwrap<{ valid: boolean; reason?: string; requiresSignIn?: boolean }>(await clientApi.post(endpoints.checkoutRecovery.peek, { token })),
  redeem: async (token: string) => unwrap<any>(await clientApi.post(endpoints.checkoutRecovery.redeem, { token })),
};
