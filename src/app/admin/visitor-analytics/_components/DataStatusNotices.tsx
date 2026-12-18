"use client";

import { Alert, Card } from "antd";
import { legacyHistory, formatCount, statusNotices, type OverviewReport } from "@/lib/visitorAnalytics";

// Data-quality messages from the API's status/meta. The legacy (pre-tracking) page-view count is shown on its OWN, never added to a total.
export default function DataStatusNotices({ report }: { report: OverviewReport }) {
  const notices = statusNotices(report);
  const legacy = legacyHistory(report);
  if (!notices.length && !legacy) return null;
  return (
    <div className="space-y-3" data-testid="status-notices">
      {notices.map((n) => (
        <Alert key={n.title} type={n.kind} showIcon title={n.title} description={n.description} />
      ))}
      {legacy && (
        <Card size="small" className="border-dashed" data-testid="legacy-history">
          <div className="text-xs font-medium text-gray-600">Earlier page-view history (before visitor tracking)</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-gray-900">{formatCount(legacy.pageViews)} page views</div>
          <p className="mt-1 text-xs text-gray-600">
            Recorded by the older page counter in these dates before visitor tracking began. Shown only for reference: they are <strong>not</strong> included in any figure above, and carry no visitor or session information.
          </p>
        </Card>
      )}
    </div>
  );
}
