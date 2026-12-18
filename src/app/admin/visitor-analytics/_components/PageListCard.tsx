/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Alert, Button, Card, Empty, Skeleton } from "antd";
import { useVisitorPages } from "@/hooks/useVisitorAnalytics";
import { apiErrorMessage } from "@/lib/apiError";
import {
  buildEntryPagesView,
  buildPopularPagesView,
  referrerPageFor,
  type EntryPagesReport,
  type PageKind,
  type PopularPagesReport,
} from "@/lib/visitorTraffic";
import { formatRange } from "@/lib/visitorAnalytics";
import Pager from "./Pager";

const TEXT: Record<
  PageKind,
  { title: string; empty: string; timeHead: string; caption: string }
> = {
  popular: {
    title: "Most viewed pages",
    empty: "No page views in this period",
    timeHead: "Avg. active time",
    caption: "Most viewed pages",
  },
  landing: {
    title: "Landing pages",
    empty: "No landing pages in this period",
    timeHead: "Avg. session duration",
    caption: "Landing pages: the first page of each session",
  },
  exit: {
    title: "Exit pages",
    empty: "No exit pages in this period",
    timeHead: "Avg. session duration",
    caption: "Exit pages: the last page of each session",
  },
};

// One page list (popular / landing / exit) with ITS OWN query, page, loading, error + Retry. The page number belongs to one date selection.
export default function PageListCard({
  kind,
  params,
  enabled,
}: {
  kind: PageKind;
  params: Record<string, string> | null;
  enabled: boolean;
}) {
  const key = JSON.stringify(params);
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key,
    page: 1,
  });
  const page = referrerPageFor(pageState, key);
  const q = useVisitorPages(kind, params, page, enabled);
  const t = TEXT[kind];
  const report =
    params === null
      ? undefined
      : (q.data as unknown as
          | PopularPagesReport
          | EntryPagesReport
          | undefined); // an invalid custom range never shows another range's numbers
  const view = report
    ? kind === "popular"
      ? buildPopularPagesView(report as unknown as PopularPagesReport)
      : buildEntryPagesView(report as unknown as EntryPagesReport, kind)
    : null;
  const refreshing = q.isFetching && q.isPlaceholderData;
  const status = (q.error as any)?.response?.status as number | undefined;
  const denied = status === 403 || status === 401;

  return (
    <Card
      size="small"
      title={t.title}
      className="h-full"
      data-testid={`pages-${kind}`}
      extra={
        report && !refreshing ? (
          <span
            className="text-xs text-gray-500"
            data-testid={`pages-${kind}-period`}
          >
            {formatRange(report.range)}
          </span>
        ) : null
      }
    >
      {params !== null && q.isError && (
        <Alert
          type={denied ? "warning" : "error"}
          showIcon
          title={
            status === 403
              ? "You don't have permission to view this report."
              : status === 401
                ? "Your session has expired. Sign in again."
                : `${t.title} could not be loaded.`
          }
          description={
            denied
              ? undefined
              : apiErrorMessage(
                  q.error,
                  "Something went wrong while loading this report.",
                )
          }
          action={
            denied ? undefined : (
              <Button size="small" onClick={() => q.refetch()}>
                Retry
              </Button>
            )
          }
        />
      )}
      {params !== null && q.isLoading && !view && !q.isError && (
        <div data-testid={`pages-${kind}-loading`} aria-busy="true">
          <Skeleton active paragraph={{ rows: 5 }} />
        </div>
      )}
      {params !== null && view && (
        <div
          className={refreshing ? "opacity-60 transition-opacity" : ""}
          aria-busy={refreshing}
        >
          {view.state !== "ready" && view.message && (
            <Alert
              type={view.message.kind}
              showIcon
              title={view.message.title}
              description={view.message.description}
              data-testid="section-message"
            />
          )}
          {view.state === "ready" && (
            <>
              {view.message && (
                <p
                  className="mb-2 text-xs text-gray-600"
                  data-testid="section-message"
                >
                  {view.message.description}
                </p>
              )}
              {view.rows.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    view.pager.total > 0 ? "No rows on this page" : t.empty
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-85 text-left text-sm">
                    <caption className="sr-only">{t.caption}</caption>
                    <thead>
                      <tr className="border-b border-gray-200 text-xs text-gray-600">
                        <th scope="col" className="py-1 pr-2 font-medium">
                          Page
                        </th>
                        {kind === "popular" && (
                          <th
                            scope="col"
                            className="py-1 pr-2 text-right font-medium"
                          >
                            Page views
                          </th>
                        )}
                        <th
                          scope="col"
                          className="py-1 pr-2 text-right font-medium"
                        >
                          Sessions
                        </th>
                        <th scope="col" className="py-1 text-right font-medium">
                          {t.timeHead}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.rows.map((r, i) => (
                        <tr
                          key={`${r.fullPath}|${i}`}
                          className="border-b border-gray-100 last:border-0"
                          data-testid={`pages-${kind}-row`}
                        >
                          <th
                            scope="row"
                            className="max-w-56 break-all py-1.5 pr-2 font-medium text-gray-900"
                            title={r.fullPath}
                          >
                            {r.path}
                          </th>
                          {kind === "popular" && (
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              {r.pageViewsText}
                            </td>
                          )}
                          <td className="py-1.5 pr-2 text-right tabular-nums">
                            {r.sessionsText}
                          </td>
                          <td
                            className="py-1.5 text-right tabular-nums"
                            title={r.timeHint}
                          >
                            {r.timeText}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Pager
                pager={view.pager}
                busy={q.isFetching}
                onPage={(p) => setPageState({ key, page: p })}
                label={`${t.title.toLowerCase()}`}
              />
              {kind === "popular" && (
                <p className="mt-2 text-xs text-gray-500">
                  Sessions = distinct sessions that viewed the page. Active time
                  is averaged only over views where it was measured; “—” means
                  never measured, not 0s.
                </p>
              )}
              {kind !== "popular" && (
                <p className="mt-2 text-xs text-gray-500">
                  Sessions are counted per session. Duration is the whole
                  session, not time on this page.
                </p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                Paths are shown without query strings or token-like segments.
              </p>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
