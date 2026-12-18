"use client";

import { Alert, Button, Dropdown } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { useVisitorExport } from "@/hooks/useVisitorExport";
import { EXPORT_DATASETS, type ExportKey } from "@/lib/visitorTraffic";

// PHASE 05E - "Export CSV" for the seven aggregate reports, always for the period currently selected above. The result notice is rendered
// by <ExportNotice/> under the toolbar so a long message never squeezes the buttons on a phone.
export function ExportButton({ dateParams, onRun, busyKey }: { dateParams: Record<string, string> | null; onRun: (k: ExportKey) => void; busyKey: ExportKey | null }) {
  return (
    <Dropdown
      trigger={["click"]}
      disabled={dateParams === null || busyKey !== null}
      menu={{
        items: EXPORT_DATASETS.map((d) => ({
          key: d.key,
          label: (
            <div>
              <div className="font-medium">{d.label}</div>
              <div className="text-xs text-gray-500">{d.description}</div>
            </div>
          ),
        })),
        onClick: ({ key }) => onRun(key as ExportKey),
      }}
    >
      <Button icon={<DownloadOutlined />} loading={busyKey !== null} disabled={dateParams === null} aria-label="Export a report as CSV for the selected period">
        {busyKey !== null ? "Preparing CSV…" : "Export CSV"}
      </Button>
    </Dropdown>
  );
}

export function ExportNoticeAlert({ notice, onRetry, onClose }: { notice: ReturnType<typeof useVisitorExport>["notice"]; onRetry: (k: ExportKey) => void; onClose: () => void }) {
  if (!notice) return null;
  if (notice.kind === "empty") return <Alert type="info" showIcon closable onClose={onClose} title="Nothing to export" description={notice.message} data-testid="export-notice" />;
  if (notice.kind === "error") {
    return (
      <Alert
        type="error" showIcon closable onClose={onClose} title="The CSV could not be created" description={notice.message} data-testid="export-notice"
        action={notice.retryable ? <Button size="small" onClick={() => onRetry(notice.key)}>Try again</Button> : undefined}
      />
    );
  }
  return (
    <Alert
      type={notice.type} showIcon closable onClose={onClose} title={notice.title} data-testid="export-notice"
      description={<div className="space-y-1">{notice.lines.map((l) => <p key={l} className="m-0">{l}</p>)}</div>}
    />
  );
}
