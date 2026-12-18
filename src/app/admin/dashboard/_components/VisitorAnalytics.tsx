"use client";

import { useVisitorAnalytics } from "@/hooks/useDashboard";
import { formatNumber } from "../../utils/format";
import DashCard from "./DashCard";

type Win = { pageViews: number; changePercent: number };

function Tile({ label, win, vs }: { label: string; win?: Win; vs: string }) {
  const change = Number(win?.changePercent);
  const hasChange = Number.isFinite(change);
  return (
    <div className="rounded-lg border border-border-subtle bg-surface-bg p-4">
      <p className="mb-1 text-sm text-text-muted">{label}</p>
      <p className="text-2xl font-bold text-text-secondary">{formatNumber(win?.pageViews)}</p>
      <p className="mt-1 text-xs font-medium text-text-muted">
        {hasChange ? (
          <>
            <span className={change < 0 ? "text-badge-discount" : "text-tertiary"}>
              {change >= 0 ? "+" : ""}
              {change}%
            </span>{" "}
            {vs}
          </>
        ) : (
          "Comparison unavailable"
        )}
      </p>
    </div>
  );
}

export default function VisitorAnalytics() {
  const q = useVisitorAnalytics();
  const a: { last_day?: Win; last_week?: Win; last_month?: Win } | undefined =
    q.data?.data ?? q.data;

  return (
    <DashCard
      title="Website visitor traffic"
      loading={q.isLoading}
      error={q.isError}
      onRetry={() => q.refetch()}
      empty={!a}
      emptyText="Visitor data is not available."
      rows={2}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile label="Last day page views" win={a?.last_day} vs="vs previous day" />
        <Tile label="Last week page views" win={a?.last_week} vs="vs previous week" />
        <Tile label="Last month page views" win={a?.last_month} vs="vs previous month" />
      </div>
    </DashCard>
  );
}
