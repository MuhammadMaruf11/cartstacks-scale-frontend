"use client";

import { Card, Empty } from "antd";
import type { BreakdownRow } from "@/lib/visitorTraffic";

// Horizontal bars: label + sessions + percentage on one line, the bar below it, so nothing overflows on a phone.
// The bar width is the API share (or a safe ratio); an unknown share draws no bar and shows "—".
export default function BreakdownList({ title, rows, testId, emptyText = "No data" }: { title: string; rows: BreakdownRow[]; testId: string; emptyText?: string }) {
  return (
    <Card size="small" title={title} className="h-full" data-testid={testId}>
      {rows.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
      ) : (
        <ul className="m-0 list-none space-y-3 p-0">
          {rows.map((r) => (
            <li key={r.key} data-testid={`${testId}-row`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 wrap-break-words font-medium text-gray-900" title={r.label}>{r.label}</span>
                <span className="shrink-0 tabular-nums text-gray-700">
                  <span data-testid="row-sessions">{r.sessionsText}</span>
                  <span className="text-gray-500"> · </span>
                  <span data-testid="row-percent" className="font-medium">{r.percentText}</span>
                </span>
              </div>
              <div
                className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-100"
                role="img"
                aria-label={`${r.label}: ${r.sessionsText} sessions, ${r.percentText} of sessions`}
              >
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${r.barPct}%` }} />
              </div>
              {r.visitors !== null && <div className="mt-0.5 text-xs text-gray-500">{r.visitorsText} {r.visitors === 1 ? "visitor" : "visitors"}</div>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
