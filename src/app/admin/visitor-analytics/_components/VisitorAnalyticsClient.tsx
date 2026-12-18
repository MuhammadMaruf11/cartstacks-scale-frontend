/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Input, Popconfirm, Skeleton } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useVisitorAnalyticsAccess } from "@/hooks/useVisitorAnalyticsAccess";
import { VISITOR_ANALYTICS_KEY, useVisitorOverview } from "@/hooks/useVisitorAnalytics";
import { apiErrorMessage } from "@/lib/apiError";
import { useVisitorExport } from "@/hooks/useVisitorExport";
import { visitorAnalyticsService } from "@/services/visitorAnalyticsService";
import { buildVisitorDataExport } from "@/lib/visitorDataExport";
import { saveJsonFile } from "@/lib/csvDownload";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { useAdminSession } from "@/hooks/useAdminSession";
import { DEFAULT_SELECTION, buildOverviewParams, formatRange, type DateSelection } from "@/lib/visitorAnalytics";
import AboutNumbers from "./AboutNumbers";
import AudienceSection from "./AudienceSection";
import EventAnalyticsSection from "./EventAnalyticsSection";
import PageAnalyticsSection from "./PageAnalyticsSection";
import DailyTrafficChart from "./DailyTrafficChart";
import DataStatusNotices from "./DataStatusNotices";
import DateRangeFilter from "./DateRangeFilter";
import { ExportButton, ExportNoticeAlert } from "./ExportMenu";
import OverviewCards from "./OverviewCards";
import TrafficSourcesSection from "./TrafficSourcesSection";
import VisitorDataManagement from "./VisitorDataManagement";

function VisitorRetentionPanel() {
  const { user } = useAdminSession();
  const [campaign, setCampaign] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const runPreview = async () => {
    setBusy(true); setError(null); setDone(null);
    try {
      const { data } = await clientApi.get(endpoints.analytics.visitorsRetentionPreview, { params: campaign.trim() ? { campaign: campaign.trim() } : {} });
      setPreview(data?.data ?? data);
    } catch (e) { setError(apiErrorMessage(e, "Retention preview failed.")); }
    finally { setBusy(false); }
  };
  const runCleanup = async () => {
    if (!preview?.counts || !preview?.confirmationToken || user?.role !== "SUPER_ADMIN") return;
    setBusy(true); setError(null);
    try {
      const { data } = await clientApi.post(endpoints.analytics.visitorsRetentionCleanup, {
        before: preview.policy.cutoff,
        ...(campaign.trim() && { campaign: campaign.trim() }),
        confirm: true,
        confirmation: preview.confirmationToken,
        expectedVisitors: preview.counts.visitors,
        expectedSessions: preview.counts.sessions,
        expectedPageViews: preview.counts.pageViews,
        expectedEvents: preview.counts.events,
      });
      const result = data?.data ?? data;
      setDone(`Removed ${result.deleted.sessions} sessions, ${result.deleted.pageViews} page views, ${result.deleted.events} events, and ${result.deleted.visitors} visitors.`);
      setPreview(null);
    } catch (e) { setError(apiErrorMessage(e, "Retention cleanup failed. Preview again before retrying.")); }
    finally { setBusy(false); }
  };
  if (user?.role !== "SUPER_ADMIN") return null;
  return (
    <Card size="small" title="Visitor data retention">
      <p className="mb-3 text-sm text-text-muted">Retention defaults to 365 days and is configurable with VISITOR_TRACKING_RETENTION_DAYS (30–3650). Optionally scope preview and cleanup to one exact UTM campaign.</p>
      <div className="flex flex-wrap gap-2">
        <Input aria-label="UTM campaign filter" placeholder="All campaigns" value={campaign} onChange={(e) => { setCampaign(e.target.value); setPreview(null); }} maxLength={100} className="max-w-xs" />
        <Button onClick={runPreview} loading={busy}>Preview eligible data</Button>
      </div>
      {error && <Alert className="mt-3" type="error" showIcon title={error} />}
      {done && <Alert className="mt-3" type="success" showIcon title={done} />}
      {preview && <div className="mt-3 space-y-2">
        <Alert type="warning" showIcon title={`Cutoff: ${preview.policy.cutoff}. This preview excludes active sessions and identifies records older than the configured retention period.`} description={`Visitors ${preview.counts.visitors}; sessions ${preview.counts.sessions}; page views ${preview.counts.pageViews}; events ${preview.counts.events}. Export the required data before cleanup.`} />
        {user?.role === "SUPER_ADMIN" && <Popconfirm title="Delete the exact records shown in this preview?" description="This operation is audited and cascades to related page views and events." okText="Delete expired data" cancelText="Cancel" onConfirm={runCleanup}>
          <Button danger disabled={busy || !preview.confirmationToken}>Delete previewed data</Button>
        </Popconfirm>}
      </div>}
    </Card>
  );
}

// The "is anything loading?" subscription lives HERE, not in the page component, so a fetch starting or finishing re-renders only this button
// (not the whole dashboard).
function RefreshButton({ disabled }: { disabled: boolean }) {
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ queryKey: [VISITOR_ANALYTICS_KEY] });
  return (
    <Button icon={<ReloadOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: [VISITOR_ANALYTICS_KEY] })} loading={fetching > 0} disabled={disabled} aria-label="Refresh visitor analytics">
      Refresh
    </Button>
  );
}

export default function VisitorAnalyticsClient() {
  const { user: adminUser } = useAdminSession();
  const { canView, isLoading: accessLoading } = useVisitorAnalyticsAccess();
  const [sel, setSel] = useState<DateSelection>(DEFAULT_SELECTION); // default: Last 7 days
  const [dataExportBusy, setDataExportBusy] = useState(false);
  const [dataExportError, setDataExportError] = useState<string | null>(null);
  const dataExportController = useRef<AbortController | null>(null);
  useEffect(() => () => dataExportController.current?.abort(), []);
  const resetFilters = useCallback(() => setSel(DEFAULT_SELECTION), []); // PHASE 05E: one click back to the default range
  const params = useMemo(() => buildOverviewParams(sel), [sel]); // null while a custom range is incomplete / invalid
  const q = useVisitorOverview(params, !accessLoading && canView);
  // PHASE 05E: export uses the SAME params as every section, so a file always matches the period on screen.
  const exp = useVisitorExport(params);

  const exportAllData = useCallback(async () => {
    if (!params || dataExportBusy) return;
    setDataExportBusy(true);
    setDataExportError(null);
    const controller = new AbortController();
    dataExportController.current = controller;
    try {
      const file = await buildVisitorDataExport(params, visitorAnalyticsService, controller.signal);
      if (controller.signal.aborted) return;
      await Promise.all(Object.entries(file.counts).map(([dataset, recordCount]) => clientApi.post(endpoints.analytics.visitorsDataExportAudit, {
        dataset, format: "json", recordCount, fromDate: file.range.fromDate, toDate: file.range.toDate,
      })));
      saveJsonFile(`cartstacks-scale-visitor-data-${file.range.fromDate}-${file.range.toDate}.json`, file);
    } catch (error) {
      if (!controller.signal.aborted) setDataExportError(error instanceof Error ? error.message : "The visitor data export could not be completed.");
    } finally {
      if (dataExportController.current === controller) {
        dataExportController.current = null;
        setDataExportBusy(false);
      }
    }
  }, [params, dataExportBusy]);

  if (accessLoading) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (!canView) {
    return (
      <div className="admin-card p-4 sm:p-6">
        <Alert type="warning" showIcon title="You don't have permission to view visitor analytics." description="Ask a Super Admin to grant the “visitor_analytics.view” permission to your role." />
      </div>
    );
  }

  const status = (q.error as any)?.response?.status as number | undefined;
  const report = params === null ? undefined : q.data; // an invalid custom range never shows another range's numbers
  // keepPreviousData: while a new range loads, the old numbers stay but are dimmed and marked busy (never mistaken for the new range)
  const refreshing = q.isFetching && q.isPlaceholderData;

  return (
    <div className="space-y-4">
      <div className="admin-card p-3 sm:p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <DateRangeFilter value={sel} onChange={setSel} onReset={resetFilters} />
          <div className="flex flex-wrap items-center gap-2">
            <ExportButton dateParams={params} onRun={exp.run} busyKey={exp.busyKey} />
            {adminUser?.role === "SUPER_ADMIN" && <Button onClick={exportAllData} loading={dataExportBusy} disabled={params === null || dataExportBusy} aria-label="Export detailed visitor data as JSON">
              Export data JSON
            </Button>}
            <RefreshButton disabled={params === null} />
          </div>
        </div>
        {report && <p className="mt-2 text-sm text-gray-700" data-testid="range-label">Showing <strong>{formatRange(report.range)}</strong> · {report.range.days} {report.range.days === 1 ? "day" : "days"} · {report.range.timezone}</p>}
      </div>

      <ExportNoticeAlert notice={exp.notice} onRetry={exp.run} onClose={exp.dismiss} />
      {dataExportError && <Alert type="error" showIcon closable onClose={() => setDataExportError(null)} title="Visitor data export incomplete" description={dataExportError} />}
      <VisitorRetentionPanel />
      <VisitorDataManagement dateParams={params} />

      {params === null && <Alert type="info" showIcon title="Choose a valid start and end date to load the report." />}

      {q.isError && (
        <Alert
          type={status === 403 || status === 401 ? "warning" : "error"}
          showIcon
          title={status === 403 ? "You don't have permission to view visitor analytics." : status === 401 ? "Your session has expired. Sign in again." : "Visitor analytics could not be loaded."}
          description={status === 403 || status === 401 ? undefined : apiErrorMessage(q.error, "Something went wrong while loading the report.")}
          action={status === 403 || status === 401 ? undefined : <Button size="small" onClick={() => q.refetch()}>Retry</Button>}
        />
      )}

      {params !== null && !report && !q.isError && (
        <>
          <OverviewCards loading report={undefined} />
          <Card><Skeleton active paragraph={{ rows: 7 }} /></Card>
        </>
      )}

      {report && (
        <div className={refreshing ? "space-y-4 opacity-60 transition-opacity" : "space-y-4"} aria-busy={refreshing}>
          <DataStatusNotices report={report} />
          <OverviewCards report={report} loading={false} />
          <Card title="Daily traffic" size="small">
            <DailyTrafficChart daily={report.daily} />
          </Card>
        </div>
      )}

      {/* PHASE 05C: both sections use the SAME date selection (params) as the overview, so one change refreshes all of them. */}
      <AboutNumbers />
      <TrafficSourcesSection params={params} enabled={!accessLoading && canView} />
      <AudienceSection params={params} enabled={!accessLoading && canView} />
      {/* PHASE 05D: pages and events, same date selection. */}
      <PageAnalyticsSection params={params} enabled={!accessLoading && canView} />
      <EventAnalyticsSection params={params} enabled={!accessLoading && canView} />
    </div>
  );
}
