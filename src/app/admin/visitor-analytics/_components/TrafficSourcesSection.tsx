"use client";

import { useState } from "react";
import { Button, Card, Empty } from "antd";
import { useVisitorTrafficSources } from "@/hooks/useVisitorAnalytics";
import { buildTrafficView, referrerPageFor } from "@/lib/visitorTraffic";
import BreakdownList from "./BreakdownList";
import { formatRange } from "@/lib/visitorAnalytics";
import SectionFrame, { MessageAlert } from "./SectionFrame";
import SummaryCards from "./SummaryCards";

// PHASE 05C - Traffic sources: channels, referrer domains (paged by the API) and UTM campaigns. Endpoint: GET /analytics/visitors/traffic-sources.
export default function TrafficSourcesSection({ params, enabled }: { params: Record<string, string> | null; enabled: boolean }) {
  // The referrer page belongs to ONE date selection: a new range starts again on page 1 (derived, no effect needed).
  const key = JSON.stringify(params);
  const [pageState, setPageState] = useState<{ key: string; page: number }>({ key, page: 1 });
  const page = referrerPageFor(pageState, key);
  const q = useVisitorTrafficSources(params, page, enabled);
  const report = params === null ? undefined : q.data; // an invalid custom range never shows another range's numbers
  const view = report ? buildTrafficView(report) : null;
  const refreshing = q.isFetching && q.isPlaceholderData;
  const go = (p: number) => setPageState({ key, page: p });

  return (
    <SectionFrame
      id="traffic-sources" title="Traffic sources" description="Where sessions come from: channel, referring website and campaign tags."
      active={params !== null} isLoading={q.isLoading} isError={q.isError} error={q.error} refreshing={refreshing} onRetry={() => q.refetch()} hasData={!!view} period={report ? formatRange(report.range) : null}
    >
      {view && (
        <>
          {view.message && <MessageAlert message={view.message} />}
          {view.state === "ready" && (
            <>
              <SummaryCards cards={view.summary} label="Traffic source totals" />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <BreakdownList title="Traffic channels" rows={view.channels} testId="channels" />
                <Card size="small" title="Referrer domains" className="h-full" data-testid="referrers">
                  {view.referrers.rows.length === 0 ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No referring websites in this period" />
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[320px] text-left text-sm">
                          <caption className="sr-only">Referring domains, by sessions</caption>
                          <thead>
                            <tr className="border-b border-gray-200 text-xs text-gray-600">
                              <th scope="col" className="py-1 pr-2 font-medium">Domain</th>
                              <th scope="col" className="py-1 pr-2 text-right font-medium">Sessions</th>
                              <th scope="col" className="py-1 pr-2 text-right font-medium">Visitors</th>
                              <th scope="col" className="py-1 text-right font-medium">Share</th>
                            </tr>
                          </thead>
                          <tbody>
                            {view.referrers.rows.map((r) => (
                              <tr key={r.domain} className="border-b border-gray-100 last:border-0" data-testid="referrer-row">
                                <th scope="row" className="max-w-[12rem] break-all py-1.5 pr-2 font-medium text-gray-900">{r.domain}</th>
                                <td className="py-1.5 pr-2 text-right tabular-nums">{r.sessionsText}</td>
                                <td className="py-1.5 pr-2 text-right tabular-nums">{r.visitorsText}</td>
                                <td className="py-1.5 text-right tabular-nums">{r.percentText}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                        <span data-testid="referrer-range">Showing {view.referrers.rangeText}</span>
                        {view.referrers.totalPages > 1 && (
                          <span className="flex items-center gap-2">
                            <Button size="small" disabled={!view.referrers.hasPrev || q.isFetching} onClick={() => go(page - 1)} aria-label="Previous referrer domains">Previous</Button>
                            <span>Page {view.referrers.page} of {view.referrers.totalPages}</span>
                            <Button size="small" disabled={!view.referrers.hasNext || q.isFetching} onClick={() => go(page + 1)} aria-label="Next referrer domains">Next</Button>
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-gray-500">Share = share of all sessions in the period, so the rows of one page do not add up to 100%.</p>
                    </>
                  )}
                </Card>
              </div>
              <Card size="small" title="Campaigns (UTM source / medium / campaign)" data-testid="campaigns">
                {view.campaigns.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No UTM-tagged sessions in this period" />
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] text-left text-sm">
                        <caption className="sr-only">Top campaigns, by sessions</caption>
                        <thead>
                          <tr className="border-b border-gray-200 text-xs text-gray-600">
                            <th scope="col" className="py-1 pr-2 font-medium">Campaign</th>
                            <th scope="col" className="py-1 pr-2 font-medium">Source</th>
                            <th scope="col" className="py-1 pr-2 font-medium">Medium</th>
                            <th scope="col" className="py-1 pr-2 text-right font-medium">Sessions</th>
                            <th scope="col" className="py-1 pr-2 text-right font-medium">Visitors</th>
                            <th scope="col" className="py-1 text-right font-medium">Share</th>
                          </tr>
                        </thead>
                        <tbody>
                          {view.campaigns.map((c, i) => (
                            <tr key={`${c.source}|${c.medium}|${c.label}|${i}`} className="border-b border-gray-100 last:border-0" data-testid="campaign-row">
                              <th scope="row" className="break-words py-1.5 pr-2 font-medium text-gray-900">{c.label}</th>
                              <td className="break-words py-1.5 pr-2">{c.source}</td>
                              <td className="break-words py-1.5 pr-2">{c.medium}</td>
                              <td className="py-1.5 pr-2 text-right tabular-nums">{c.sessionsText}</td>
                              <td className="py-1.5 pr-2 text-right tabular-nums">{c.visitorsText}</td>
                              <td className="py-1.5 text-right tabular-nums">{c.percentText}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">Top campaigns by sessions only; a list of the biggest tagged campaigns, not every campaign. Share = of all sessions.</p>
                  </>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </SectionFrame>
  );
}
