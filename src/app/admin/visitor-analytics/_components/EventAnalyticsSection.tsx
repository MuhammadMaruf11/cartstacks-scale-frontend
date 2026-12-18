"use client";

import type { ReactNode } from "react";
import { Alert, Card, Empty } from "antd";
import { useVisitorEvents } from "@/hooks/useVisitorAnalytics";
import { buildEventsView, type ProductRowView } from "@/lib/visitorTraffic";
import { formatRange } from "@/lib/visitorAnalytics";
import SectionFrame, { MessageAlert } from "./SectionFrame";
import SummaryCards from "./SummaryCards";

function Bar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-100" role="img" aria-label={label}>
      <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Table({ caption, head, minW, children }: { caption: string; head: { label: string; right?: boolean }[]; minW: string; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${minW} text-left text-sm`}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-gray-200 text-xs text-gray-600">
            {head.map((h, i) => <th key={h.label} scope="col" className={`py-1 ${i < head.length - 1 ? "pr-2" : ""} font-medium ${h.right ? "text-right" : ""}`}>{h.label}</th>)}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Products({ title, rows, testId, emptyText }: { title: string; rows: ProductRowView[]; testId: string; emptyText: string }) {
  return (
    <Card size="small" title={title} className="h-full" data-testid={testId}>
      {rows.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} /> : (
        <Table caption={title} minW="min-w-[300px]" head={[{ label: "Product" }, { label: "Events", right: true }, { label: "Sessions", right: true }]}>
          {rows.map((p, i) => (
            <tr key={`${p.idText}|${i}`} className="border-b border-gray-100 last:border-0" data-testid={`${testId}-row`}>
              <th scope="row" className="break-words py-1.5 pr-2 font-medium text-gray-900">{p.name}<div className="text-xs font-normal text-gray-500">ID {p.idText}</div></th>
              <td className="py-1.5 pr-2 text-right tabular-nums">{p.eventsText}</td>
              <td className="py-1.5 text-right tabular-nums">{p.sessionsText}</td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

// PHASE 05D - Event analytics. Endpoint: GET /analytics/visitors/events. No revenue is shown: the browser-reported order value is not even parsed.
export default function EventAnalyticsSection({ params, enabled }: { params: Record<string, string> | null; enabled: boolean }) {
  const q = useVisitorEvents(params, enabled);
  const report = params === null ? undefined : q.data;
  const view = report ? buildEventsView(report) : null;
  const refreshing = q.isFetching && q.isPlaceholderData;

  return (
    <SectionFrame
      id="event-analytics" title="Event analytics" description="Storefront actions: product views and clicks, searches, cart, checkout, orders and banner clicks."
      active={params !== null} isLoading={q.isLoading} isError={q.isError} error={q.error} refreshing={refreshing} onRetry={() => q.refetch()} hasData={!!view} period={report ? formatRange(report.range) : null}
    >
      {view && (
        <>
          {view.message && <MessageAlert message={view.message} />}
          {view.state === "ready" && (
            <>
              <SummaryCards cards={view.tiles} label="Event totals" />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <Card size="small" title="Events by type" className="h-full" data-testid="event-breakdown">
                  <ul className="m-0 list-none space-y-3 p-0">
                    {view.breakdown.map((r) => (
                      <li key={r.type} data-testid="event-row">
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="min-w-0 break-words font-medium text-gray-900">{r.label}</span>
                          <span className="shrink-0 tabular-nums text-gray-700"><span data-testid="event-count">{r.eventsText}</span><span className="text-gray-500"> · {r.sessionsText} sessions</span></span>
                        </div>
                        <Bar pct={r.barPct} label={`${r.label}: ${r.eventsText} events, ${r.sessionsText} sessions`} />
                        {r.note && <div className="mt-0.5 text-xs text-gray-500">{r.note}</div>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-gray-500">Bars compare these counts with each other. Events are actions; one session can record many.</p>
                </Card>
                <Card size="small" title="Conversion funnel (sessions)" className="h-full" data-testid="funnel">
                  {view.funnel ? (
                    <>
                      <ol className="m-0 list-none space-y-3 p-0">
                        {view.funnel.steps.map((s) => (
                          <li key={s.key} data-testid="funnel-step">
                            <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-gray-900">{s.label}</span><span className="tabular-nums text-gray-700" data-testid="funnel-count">{s.sessionsText}</span></div>
                            <Bar pct={s.barPct} label={`${s.label}: ${s.sessionsText} sessions`} />
                          </li>
                        ))}
                      </ol>
                      <div className="mt-4 rounded border border-gray-200 p-2">
                        <div className="text-xs font-medium text-gray-600">{view.funnel.rateLabel}</div>
                        <div className="text-xl font-semibold tabular-nums text-gray-900" data-testid="funnel-rate">{view.funnel.rateText}</div>
                        <div className="text-xs text-gray-500">{view.funnel.rateHint}</div>
                      </div>
                      <p className="mt-2 text-xs text-gray-500">Each step counts distinct sessions that did that action in the period, not necessarily in order. Only the checkout-to-order rate is a rate; no other conversion rate is shown. Revenue is in Orders, not here.</p>
                    </>
                  ) : <Alert type="info" showIcon title="Funnel is not available for this period." />}
                </Card>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <Products title="Top viewed products" rows={view.viewedProducts} testId="viewed-products" emptyText="No product views in this period" />
                <Products title="Top clicked products" rows={view.clickedProducts} testId="clicked-products" emptyText="No product clicks in this period" />
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <Card size="small" title="Search query lengths" className="h-full" data-testid="search-terms">
                  {view.searchTerms.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No searches in this period" /> : (
                    <>
                      <Table caption="Top search terms" minW="min-w-[420px]" head={[{ label: "Term" }, { label: "Searches", right: true }, { label: "Sessions", right: true }, { label: "No results", right: true }, { label: "Avg. results", right: true }]}>
                        {view.searchTerms.map((t, i) => (
                          <tr key={`${t.term}|${i}`} className="border-b border-gray-100 last:border-0" data-testid="search-row">
                            <th scope="row" className="break-words py-1.5 pr-2 font-medium text-gray-900">{t.term}</th>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{t.searchesText}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{t.sessionsText}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{t.noResultsText}</td>
                            <td className="py-1.5 text-right tabular-nums">{t.avgResultsText}</td>
                          </tr>
                        ))}
                      </Table>
                      <p className="mt-2 text-xs text-gray-500">Aggregated by term only: no visitor is attached to a search. “—” = result count not reported.</p>
                    </>
                  )}
                </Card>
                <Card size="small" title="Banner clicks" className="h-full" data-testid="banners">
                  {view.banners.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No banner clicks in this period" /> : (
                    <Table caption="Banner clicks" minW="min-w-[300px]" head={[{ label: "Placement" }, { label: "Banner" }, { label: "Clicks", right: true }, { label: "Sessions", right: true }]}>
                      {view.banners.map((b, i) => (
                        <tr key={`${b.placement}|${b.bannerId}|${i}`} className="border-b border-gray-100 last:border-0" data-testid="banner-row">
                          <th scope="row" className="break-words py-1.5 pr-2 font-medium text-gray-900">{b.placement}</th>
                          <td className="break-all py-1.5 pr-2 text-gray-700">{b.bannerId}</td>
                          <td className="py-1.5 pr-2 text-right tabular-nums">{b.clicksText}</td>
                          <td className="py-1.5 text-right tabular-nums">{b.sessionsText}</td>
                        </tr>
                      ))}
                    </Table>
                  )}
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </SectionFrame>
  );
}
