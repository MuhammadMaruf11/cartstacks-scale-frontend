"use client";

import { Alert, Card, Empty } from "antd";
import { useVisitorAudience } from "@/hooks/useVisitorAnalytics";
import { buildAudienceView } from "@/lib/visitorTraffic";
import BreakdownList from "./BreakdownList";
import { formatRange } from "@/lib/visitorAnalytics";
import SectionFrame, { MessageAlert } from "./SectionFrame";
import SummaryCards from "./SummaryCards";

// PHASE 05C - Audience: device, browser, operating system and (when a trusted CDN header exists) country. Endpoint: GET /analytics/visitors/audience.
export default function AudienceSection({ params, enabled }: { params: Record<string, string> | null; enabled: boolean }) {
  const q = useVisitorAudience(params, enabled);
  const report = params === null ? undefined : q.data;
  const view = report ? buildAudienceView(report) : null;
  const refreshing = q.isFetching && q.isPlaceholderData;
  const c = view?.countries;

  return (
    <SectionFrame
      id="audience" title="Audience" description="What visitors use: device, browser, operating system and country. Counted per session."
      active={params !== null} isLoading={q.isLoading} isError={q.isError} error={q.error} refreshing={refreshing} onRetry={() => q.refetch()} hasData={!!view} period={report ? formatRange(report.range) : null}
    >
      {view && (
        <>
          {view.message && <MessageAlert message={view.message} />}
          {view.state === "ready" && (
            <>
              <SummaryCards cards={view.summary} label="Audience totals" />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                <BreakdownList title="Devices" rows={view.devices} testId="devices" />
                <BreakdownList title="Browsers" rows={view.browsers} testId="browsers" />
                <BreakdownList title="Operating systems" rows={view.operatingSystems} testId="operating-systems" />
              </div>
              <Card size="small" title="Countries" data-testid="countries">
                {c?.kind === "not_configured" && (
                  <Alert type="info" showIcon title={c.title} description={<div className="space-y-1"><p className="m-0">{c.description}</p><p className="m-0 text-xs text-gray-600">{c.hint}</p></div>} data-testid="country-unavailable" />
                )}
                {c?.kind === "ready" && (c.rows.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No countries recorded in this period" />
                ) : (
                  <BreakdownList title="Top countries" rows={c.rows} testId="country-list" />
                ))}
                {c?.kind === "ready" && (
                  <div className="mt-2 space-y-1 text-xs text-gray-600">
                    {c.unknown && <p className="m-0" data-testid="country-unknown">Country not recorded for {c.unknown.sessionsText} sessions ({c.unknown.percentText}).</p>}
                    <p className="m-0">{c.note}</p>
                  </div>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </SectionFrame>
  );
}
