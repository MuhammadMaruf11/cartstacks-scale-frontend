/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { visitorAnalyticsService } from "@/services/visitorAnalyticsService";
import {
  audienceQueryParams,
  eventsQueryParams,
  pagesQueryParams,
  trafficQueryParams,
  type PageKind,
} from "@/lib/visitorTraffic";

export const VISITOR_ANALYTICS_KEY = "visitor-analytics";

/** `params === null` means "nothing valid to request yet" (e.g. an incomplete custom range): the query stays idle. */
export const useVisitorOverview = (
  params: Record<string, string> | null,
  enabled = true,
) =>
  useQuery({
    queryKey: [VISITOR_ANALYTICS_KEY, "overview", params],
    queryFn: ({ signal }) =>
      visitorAnalyticsService.overview(
        params as Record<string, string>,
        signal,
      ),
    enabled: enabled && params !== null,
    staleTime: 60_000, // reports are aggregates over finished/ongoing days: a minute is fresh enough, and tab focus does not refetch
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData, // the previous range stays visible (dimmed) while a new one loads
    retry: (count, err: any) => {
      const status = err?.response?.status;
      return !(status && status >= 400 && status < 500) && count < 1; // never retry 400/401/403/404
    },
  });

// PHASE 05C - same caching rules as the overview. The date params are shared with it, so one date change refreshes all three reports.
const reportOptions = {
  staleTime: 60_000,
  refetchOnWindowFocus: false,
  placeholderData: keepPreviousData,
  retry: (count: number, err: any) => {
    const status = err?.response?.status;
    return !(status && status >= 400 && status < 500) && count < 1; // never retry 400/401/403/404
  },
};

export const useVisitorTrafficSources = (
  params: Record<string, string> | null,
  page: number,
  enabled = true,
) => {
  const query = trafficQueryParams(params, page);
  return useQuery({
    queryKey: [VISITOR_ANALYTICS_KEY, "traffic-sources", query],
    queryFn: ({ signal }) =>
      visitorAnalyticsService.trafficSources(
        query as Record<string, string>,
        signal,
      ),
    enabled: enabled && query !== null,
    ...reportOptions,
  });
};

export const useVisitorAudience = (
  params: Record<string, string> | null,
  enabled = true,
) => {
  const query = audienceQueryParams(params);
  return useQuery({
    queryKey: [VISITOR_ANALYTICS_KEY, "audience", query],
    queryFn: ({ signal }) =>
      visitorAnalyticsService.audience(query as Record<string, string>, signal),
    enabled: enabled && query !== null,
    ...reportOptions,
  });
};

// PHASE 05D - one query per page list (each has its own page) and one for events. Same date params and caching as every other report.
type VisitorPagesReport =
  | Awaited<ReturnType<typeof visitorAnalyticsService.popularPages>>
  | Awaited<ReturnType<typeof visitorAnalyticsService.entryPages>>;

export const useVisitorPages = (
  kind: PageKind,
  params: Record<string, string> | null,
  page: number,
  enabled = true,
) => {
  const query = pagesQueryParams(params, page);
  return useQuery<VisitorPagesReport>({
    queryKey: [VISITOR_ANALYTICS_KEY, "pages", kind, query],
    queryFn: ({ signal }) =>
      kind === "popular"
        ? visitorAnalyticsService.popularPages(
            query as Record<string, string>,
            signal,
          )
        : visitorAnalyticsService.entryPages(
            kind,
            query as Record<string, string>,
            signal,
          ),
    enabled: enabled && query !== null,
    ...reportOptions,
  });
};

export const useVisitorEvents = (
  params: Record<string, string> | null,
  enabled = true,
) => {
  const query = eventsQueryParams(params);
  return useQuery({
    queryKey: [VISITOR_ANALYTICS_KEY, "events", query],
    queryFn: ({ signal }) =>
      visitorAnalyticsService.events(query as Record<string, string>, signal),
    enabled: enabled && query !== null,
    ...reportOptions,
  });
};
