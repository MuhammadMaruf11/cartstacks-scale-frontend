"use client";

import PageListCard from "./PageListCard";

// PHASE 05D - Page analytics: three independent lists (each with its own request, page and states) over the shared date selection.
// Endpoints: GET /analytics/visitors/pages, /pages/landing, /pages/exit.
export default function PageAnalyticsSection({ params, enabled }: { params: Record<string, string> | null; enabled: boolean }) {
  return (
    <section aria-labelledby="page-analytics-title" data-testid="section-page-analytics" className="space-y-3">
      <div>
        <h2 id="page-analytics-title" className="text-lg font-semibold text-gray-900">Page analytics</h2>
        <p className="text-sm text-gray-600">Which pages are viewed, where sessions start and where they end.</p>
      </div>
      <PageListCard kind="popular" params={params} enabled={enabled} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <PageListCard kind="landing" params={params} enabled={enabled} />
        <PageListCard kind="exit" params={params} enabled={enabled} />
      </div>
    </section>
  );
}
