import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { chunkIds, parseSummary, type ProductMetrics } from "@/lib/productAnalytics";

// MINI PHASE 14B - admin Product List metrics. ONE batched request per page of products (the backend takes up to 100 ids per
// call, so a normal 10-100 row page is exactly one request; anything larger is split, never one request per product).
export const productAnalyticsService = {
  getSummary: async (productIds: string[], signal?: AbortSignal): Promise<Record<string, ProductMetrics>> => {
    const batches = chunkIds(productIds);
    const parts = await Promise.all(
      batches.map(async (ids) => {
        const { data } = await clientApi.get(endpoints.analytics.productsSummary, {
          params: { productIds: ids.join(",") },
          signal,
        });
        return parseSummary(data);
      }),
    );
    return Object.assign({}, ...parts);
  },
};
