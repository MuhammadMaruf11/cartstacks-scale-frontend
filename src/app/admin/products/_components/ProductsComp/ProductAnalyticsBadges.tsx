"use client";

import { Skeleton, Tooltip } from "antd";
import { METRIC_LABELS, metricCells, type MetricKey, type ProductMetrics } from "@/lib/productAnalytics";

export type AnalyticsStatus = "loading" | "error" | "ready";

const ORDER: MetricKey[] = ["viewsClicks", "addToCart", "incompleteOrders", "ordered"];

// MINI PHASE 14B - the four per-product metrics shown beside the product name on the Product List (aggregated counts only).
export default function ProductAnalyticsBadges({
  metrics,
  status,
  compact = false,
}: {
  metrics: ProductMetrics | undefined;
  status: AnalyticsStatus;
  compact?: boolean;
}) {
  const cells = metricCells(metrics);
  // A product missing from a successful response has no recorded activity: zeros (the API also returns explicit zero rows).
  const noActivity =
    status === "ready" && (!metrics || (metrics.views + metrics.clicks + metrics.addToCart + metrics.incompleteOrders + metrics.orders === 0));

  return (
    <div
      role="group"
      aria-label="Product analytics, last 30 days"
      className={`grid gap-1.5 ${compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"} min-w-[220px] max-w-[320px]`}
    >
      {ORDER.map((k) => {
        const meta = METRIC_LABELS[k];
        const value = status === "ready" ? cells[k] : "—";
        return (
          <Tooltip key={k} title={status === "error" ? "Analytics could not be loaded." : meta.tip}>
            <div
              className="rounded-md border border-border-subtle bg-surface-muted px-2 py-1 leading-tight"
              aria-label={`${meta.label}: ${value}`}
            >
              <div className="truncate text-[10px] font-medium text-text-secondary/80">{meta.short}</div>
              {status === "loading" ? (
                <Skeleton.Input active size="small" style={{ width: 48, minWidth: 48, height: 16 }} />
              ) : (
                <div className={`text-xs font-semibold tabular-nums ${noActivity || status === "error" ? "text-text-muted" : "text-primary"}`}>
                  {value}
                </div>
              )}
            </div>
          </Tooltip>
        );
      })}
    </div>
  );
}
