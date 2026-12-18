/* eslint-disable react-hooks/purity */
"use client";

import { useMemo } from "react";
import { useDashboardOverview, useRevenueTrend } from "@/hooks/useDashboard";
import { formatBDT, formatNumber } from "../../utils/format";
import DashCard from "./DashCard";

interface Point {
  date: string;
  revenue: number;
  orders: number;
}

const DAY = 24 * 60 * 60 * 1000;

function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
      <p className="text-sm text-text-muted">{label}</p>
      <p className="mt-1 truncate text-2xl font-bold text-text-secondary">
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-text-muted">{note}</p>}
    </div>
  );
}

export default function SalesAnalytics() {
  const overviewQ = useDashboardOverview();
  const trendQ = useRevenueTrend(60);

  const overview = overviewQ.data?.data ?? overviewQ.data;
  const trend: Point[] = useMemo(() => {
    const raw = trendQ.data?.data ?? trendQ.data ?? [];
    return Array.isArray(raw) ? raw : [];
  }, [trendQ.data]);

  const totalRevenue = Number(overview?.totalSales);
  const totalOrders = Number(overview?.totalOrders);
  const aov = totalOrders > 0 ? totalRevenue / totalOrders : null;

  const { last30, prev30, hasPrev } = useMemo(() => {
    const now = Date.now();
    let last = 0;
    let prev = 0;
    let prevSeen = false;
    for (const p of trend) {
      const age = now - new Date(p.date).getTime();
      if (age <= 30 * DAY) last += Number(p.revenue) || 0;
      else if (age <= 60 * DAY) {
        prev += Number(p.revenue) || 0;
        prevSeen = true;
      }
    }
    return { last30: last, prev30: prev, hasPrev: prevSeen && prev > 0 };
  }, [trend]);

  const growth = hasPrev ? ((last30 - prev30) / prev30) * 100 : null;

  // FIX: Generate all last 30 days explicitly so missing days default to 0 revenue
  const chart = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of trend) {
      const dateKey = new Date(p.date).toISOString().split("T")[0];
      map.set(dateKey, Number(p.revenue) || 0);
    }

    const result = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * DAY);
      const dateKey = d.toISOString().split("T")[0];
      result.push({
        date: dateKey,
        revenue: map.get(dateKey) ?? 0,
      });
    }
    return result;
  }, [trend]);

  const max = Math.max(1, ...chart.map((c) => c.revenue));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {overviewQ.isError ? (
          <div className="sm:col-span-2 xl:col-span-4">
            <DashCard
              title="Key figures"
              error
              onRetry={() => overviewQ.refetch()}
            >
              {null}
            </DashCard>
          </div>
        ) : overviewQ.isLoading ? (
          <div className="sm:col-span-2 xl:col-span-4">
            <DashCard title="Key figures" loading rows={2}>
              {null}
            </DashCard>
          </div>
        ) : (
          <>
            <Kpi
              label="Total revenue"
              value={formatBDT(totalRevenue)}
              note="Excludes cancelled, refunded and failed-delivery orders"
            />
            <Kpi
              label="Orders"
              value={formatNumber(totalOrders)}
              note="Same exclusions as revenue"
            />
            <Kpi
              label="Average order value"
              value={aov === null ? "—" : formatBDT(aov)}
            />
            <Kpi
              label="Active products"
              value={formatNumber(overview?.totalProducts)}
              note="Registered customer accounts"
            />
          </>
        )}
      </div>

      <DashCard
        title="Revenue, last 30 days"
        hint={
          growth === null
            ? "Comparison with the previous 30 days is unavailable (no earlier sales)."
            : `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}% vs the previous 30 days`
        }
        loading={trendQ.isLoading}
        error={trendQ.isError}
        onRetry={() => trendQ.refetch()}
        empty={chart.every((c) => c.revenue === 0)}
        emptyText="No sales recorded in the last 30 days."
      >
        <div
          className="flex h-40 items-end gap-1"
          role="img"
          aria-label="Daily revenue for the last 30 days"
        >
          {chart.map((c) => (
            <div
              key={c.date}
              title={`${new Date(c.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}: ${formatBDT(c.revenue)}`}
              className="w-full flex-1 rounded-t bg-primary/70 hover:bg-primary transition-all"
              style={{ height: `${Math.max(3, (c.revenue / max) * 100)}%` }}
            />
          ))}
        </div>
        <p className="mt-3 text-sm text-text-muted">
          Last 30 days total:{" "}
          <span className="font-semibold text-text-secondary">
            {formatBDT(last30)}
          </span>
        </p>
      </DashCard>
    </div>
  );
}
