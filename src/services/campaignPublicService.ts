import { PROMOTIONS_TAG } from "@/lib/cacheTags";
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

export async function getActiveCampaign() {
  try {
    const res = await api<any>(endpoints.campaign.active, { next: { revalidate: 30, tags: [PROMOTIONS_TAG] } });
    return res.data ?? null;
  } catch {
    return null;
  }
}

export async function getActiveCampaignProducts(params?: { page?: number; limit?: number }) {
  try {
    const res = await api<any>(endpoints.campaign.activeProducts, {
      params: { page: params?.page, limit: params?.limit },
      next: { revalidate: 30, tags: [PROMOTIONS_TAG] },
    });
    return res.data ?? { campaign: null, data: [], meta: { total: 0, page: 1, limit: 12, totalPages: 0 } };
  } catch {
    return { campaign: null, data: [], meta: { total: 0, page: 1, limit: 12, totalPages: 0 } };
  }
}
