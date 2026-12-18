"use client";

import { Card, Skeleton } from "antd";
import { buildMetricCards, type OverviewReport } from "@/lib/visitorAnalytics";

// One card per metric, showing the API value as-is. "—" = unavailable (null), "0" = a real zero.
export default function OverviewCards({ report, loading }: { report?: OverviewReport; loading: boolean }) {
  const cards = report ? buildMetricCards(report) : null;
  const placeholders = ["Total visitors", "Total sessions", "Total page views", "New visitors", "Returning visitors", "Avg. session duration", "Pages per session"];
  return (
    <ul className="grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-3 xl:grid-cols-4" aria-label="Overview metrics">
      {(cards ?? placeholders.map((t) => ({ key: t, title: t, value: "", hint: "", exact: null }))).map((c) => (
        <li key={c.key}>
          <Card size="small" className="h-full">
            <div className="text-xs font-medium text-gray-600">{c.title}</div>
            {loading && !cards ? (
              <Skeleton active paragraph={false} title={{ width: "60%" }} className="mt-2" />
            ) : (
              <>
                <div
                  className="mt-1 text-2xl font-semibold tabular-nums text-gray-900"
                  data-testid={`metric-${c.key}`}
                  title={c.exact !== null && c.exact !== undefined ? `Exact value: ${c.exact}` : "Unavailable"}
                  aria-label={`${c.title}: ${c.value === "—" ? "unavailable" : c.value}`}
                >
                  {c.value}
                </div>
                <div className="mt-1 text-xs text-gray-500">{c.hint}</div>
              </>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}
