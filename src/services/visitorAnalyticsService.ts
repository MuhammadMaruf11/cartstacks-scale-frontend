import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { parseOverviewResponse, type OverviewReport } from "@/lib/visitorAnalytics";
import {
  parseAudienceResponse, parseEntryPagesResponse, parseEventsResponse, parsePopularPagesResponse, parseTrafficResponse,
  type AudienceReport, type EntryPagesReport, type EventsReport, type PageKind, type PopularPagesReport, type TrafficReport,
} from "@/lib/visitorTraffic";

// PHASE 05B - Visitor Analytics (Phase 05A API). The API wraps every success as { success, data }; the report itself is validated
// (shape only) by parseOverviewResponse. No totals are computed here or anywhere in the browser.
export const visitorAnalyticsService = {
  overview: async (params: Record<string, string>, signal?: AbortSignal): Promise<OverviewReport> => {
    const res = await clientApi.get(endpoints.analytics.visitorsOverview, { params, signal });
    return parseOverviewResponse(res.data);
  },
  // PHASE 05C - the same date params as the overview, plus page/pageSize (referrer domains) and limit (top campaigns).
  trafficSources: async (params: Record<string, string>, signal?: AbortSignal): Promise<TrafficReport> => {
    const res = await clientApi.get(endpoints.analytics.visitorsTrafficSources, { params, signal });
    return parseTrafficResponse(res.data);
  },
  // date params + limit (top countries)
  audience: async (params: Record<string, string>, signal?: AbortSignal): Promise<AudienceReport> => {
    const res = await clientApi.get(endpoints.analytics.visitorsAudience, { params, signal });
    return parseAudienceResponse(res.data);
  },
  // PHASE 05D - page lists: date params + page/pageSize (paged by the API). popular rows differ from landing/exit rows.
  popularPages: async (params: Record<string, string>, signal?: AbortSignal): Promise<PopularPagesReport> => {
    const res = await clientApi.get(endpoints.analytics.visitorsPages, { params, signal });
    return parsePopularPagesResponse(res.data);
  },
  entryPages: async (kind: Exclude<PageKind, "popular">, params: Record<string, string>, signal?: AbortSignal): Promise<EntryPagesReport> => {
    const res = await clientApi.get(kind === "landing" ? endpoints.analytics.visitorsPagesLanding : endpoints.analytics.visitorsPagesExit, { params, signal });
    return parseEntryPagesResponse(res.data);
  },
  // date params + limit (top products / search terms / banners)
  events: async (params: Record<string, string>, signal?: AbortSignal): Promise<EventsReport> => {
    const res = await clientApi.get(endpoints.analytics.visitorsEvents, { params, signal });
    return parseEventsResponse(res.data);
  },
  dataExportPage: async (params: Record<string, string>, signal?: AbortSignal) => {
    const res = await clientApi.get(endpoints.analytics.visitorsDataExport, { params, signal });
    // The global response envelope wraps service output as { success, data }.
    return res.data?.data ?? res.data;
  },
};
