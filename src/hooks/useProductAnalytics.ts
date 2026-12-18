import { useQuery } from "@tanstack/react-query";
import { productAnalyticsService } from "@/services/productAnalyticsService";

// MINI PHASE 14B - metrics for the products on the CURRENT Product List page. The query key is the (sorted) set of visible
// product ids, so a new page / search / filter / sort result is a different key: it never shows the previous page's counts
// (previous data is never kept as a placeholder) and every row of the same page shares one request. Only runs when the user may see analytics.
export function useProductAnalyticsSummary(productIds: string[], enabled: boolean) {
  return useQuery({
    queryKey: ["product-analytics", "summary", productIds.join(",")],
    queryFn: ({ signal }) => productAnalyticsService.getSummary(productIds, signal),
    enabled: enabled && productIds.length > 0,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
