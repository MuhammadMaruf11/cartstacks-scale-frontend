/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Collapse, Modal, Segmented, Table, Tag, Upload } from "antd";
import toast from "react-hot-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import endpoints from "@/lib/endpoints";
import { subscriberCsvService } from "@/services/subscriberCsvService";
import {
  ACTION_LABEL, rowIdentifier, CONSENT_WARNING_POINTS, CONSENT_WARNING_TITLE, canConfirm, canRetry, filterRows, hasProblemRows, previewTiles, resultHeadline,
  resultTiles, rowStatusText, type CsvRowView, type RowFilter, type SubscriberCsvBatch, type Tile,
} from "@/lib/subscriberCsv";

const E = endpoints.newsletter.subscriberCsv;
const msg = (e: any, fallback: string) => {
  const m = e?.response?.data?.message ?? e?.message;
  return Array.isArray(m) ? m.join(" ") : typeof m === "string" && m ? m : fallback;
};
const toneClass: Record<Tile["tone"], string> = { neutral: "border-border", good: "border-green-300 bg-green-50", warn: "border-amber-300 bg-amber-50", bad: "border-red-300 bg-red-50" };

function Tiles({ tiles }: { tiles: Tile[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.key} className={`rounded border p-2 ${toneClass[t.tone]}`}>
          <div className="text-lg font-semibold">{t.value.toLocaleString("en-US")}</div>
          <div className="text-xs text-text-secondary">{t.label}</div>
        </div>
      ))}
    </div>
  );
}

function ConsentWarning() {
  return (
    <Alert type="warning" showIcon title={<b>{CONSENT_WARNING_TITLE}</b>}
      description={<ul className="ml-4 list-disc text-sm">{CONSENT_WARNING_POINTS.map((p) => <li key={p}>{p}</li>)}</ul>} />
  );
}

function FieldGuide() {
  const { data, isError } = useQuery({ queryKey: ["subscriber-csv-guide"], queryFn: subscriberCsvService.guide, staleTime: 5 * 60_000 });
  if (isError) return <p className="text-sm text-red-600">The field guide could not be loaded.</p>;
  if (!data) return <p className="text-sm text-text-secondary">Loading…</p>;
  const list = (items: string[]) => <ul className="ml-4 list-disc text-sm">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
  return (
    <div className="space-y-3 text-sm">
      <p>Limits: {data.limits.maxFileSizeLabel}, up to {data.limits.maxRows.toLocaleString("en-US")} rows per file. {data.limits.encoding}</p>
      <Table size="small" rowKey="name" pagination={false} scroll={{ x: "max-content" }} dataSource={data.columns}
        columns={[
          { title: "Column", dataIndex: "name", render: (v: string, r: any) => <span><b>{v}</b> {r.kind === "reference" && <Tag>read-only</Tag>}</span> },
          { title: "Required", dataIndex: "required", render: (v: string, r: any) => (v === "always" ? <Tag color="red">Required</Tag> : v === "either" ? <Tag color="orange">Email or phone</Tag> : r.kind === "reference" ? "—" : "Optional") },
          { title: "What it means", dataIndex: "description", render: (v: string) => <span className="block max-w-xl">{v}</span> },
          { title: "Accepted values", dataIndex: "accepted" },
          { title: "Example", dataIndex: "example" },
        ]} />
      <div><b>Matching (create vs update)</b>{list(data.rules.matching)}</div>
      <div><b>Blank cells</b>{list(data.rules.blankCells)}</div>
      <div><b>Consent rules</b>{list(data.rules.consent)}</div>
      <div><b>Safety</b>{list(data.rules.safety)}</div>
      <p>Accepted consentStatus values (for reference only, never applied): {data.consentStatuses.join(", ")}.</p>
    </div>
  );
}

export default function SubscriberCsvImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [batch, setBatch] = useState<SubscriberCsvBatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<RowFilter>("problems");

  useEffect(() => { if (!open) { setBatch(null); setBusy(false); setFilter("problems"); } }, [open]);

  const finished = batch?.status === "COMPLETED" || batch?.status === "COMPLETED_WITH_ERRORS";
  const rows = batch?.rows ?? [];
  const shown = filterRows(rows, filter);
  const preview = batch?.summary?.preview;
  const result = batch?.summary?.result;

  const run = async (fn: () => Promise<SubscriberCsvBatch>, fallback: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const b = await fn();
      setBatch(b);
      if (b.status !== "PREVIEWED") qc.invalidateQueries({ queryKey: ["newsletter-contacts"] });
      return b;
    } catch (e) {
      toast.error(msg(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const onFile = (file: File) => {
    if (!/\.csv$/i.test(file.name)) { toast.error("Upload a .csv file (UTF-8). In Excel use “CSV UTF-8 (Comma delimited)”."); return false; }
    if (file.size > 2 * 1024 * 1024) { toast.error("The file is larger than 2 MB. Split it into smaller files."); return false; }
    void run(() => subscriberCsvService.preview(file), "The file could not be checked");
    return false;
  };

  const download = (path: string, name: string) => subscriberCsvService.download(path, name).catch((e) => toast.error(msg(e, "Download failed")));

  const columns = [
    { title: "Row", dataIndex: "line", width: 60 },
    { title: "Email / phone", render: (_: unknown, r: CsvRowView) => <span className="break-all">{rowIdentifier(r)}{!r.email && r.phone ? <Tag className="!ml-1">phone-only</Tag> : null}</span> },
    { title: "Action", dataIndex: "action", width: 90, render: (a: CsvRowView["action"]) => <Tag color={a === "CREATE" ? "green" : a === "UPDATE" ? "blue" : "default"}>{ACTION_LABEL[a]}</Tag> },
    { title: "Result", width: 170, render: (_: unknown, r: CsvRowView) => rowStatusText(r) },
    {
      title: "Errors / warnings",
      render: (_: unknown, r: CsvRowView) => (
        <div className="space-y-0.5 text-xs">
          {r.errors.map((x, i) => <div key={`e${i}`} className="text-red-600">{x}</div>)}
          {r.failure && <div className="text-red-600">{r.failure}</div>}
          {r.warnings.map((x, i) => <div key={`w${i}`} className="text-amber-700">{x}</div>)}
        </div>
      ),
    },
  ];

  return (
    <Modal open={open} onCancel={onClose} width={960} title="Import subscribers from CSV" footer={null} destroyOnClose mask={{ closable: !busy }}>
      <div className="space-y-3">
        <ConsentWarning />
        <p className="text-xs text-text-secondary">Every row needs an <b>email</b> or a <b>phone number</b>. Contacts are matched by email; if the email is blank, by phone number.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="small" onClick={() => download(E.template, "cartstacks-scale-newsletter-subscribers-template.csv")}>Download template</Button>
          <Button size="small" onClick={() => download(E.sample, "cartstacks-scale-newsletter-subscribers-sample.csv")}>Download sample</Button>
        </div>
        <Collapse size="small" items={[{ key: "g", label: "Field guide — columns, matching and consent rules", children: <FieldGuide /> }]} />

        {!batch && (
          <Upload.Dragger accept=".csv" maxCount={1} showUploadList={false} beforeUpload={onFile} disabled={busy}>
            <p className="py-4 text-sm">{busy ? "Checking your file…" : "Click or drop a .csv file here. Nothing is saved until you confirm."}</p>
          </Upload.Dragger>
        )}

        {batch && (
          <>
            <div className="text-sm text-text-secondary">File: <b>{batch.fileName}</b> · {batch.totalRows.toLocaleString("en-US")} rows</div>
            {batch.warnings.map((w) => <Alert key={w} type="info" showIcon title={w} />)}

            {finished && result ? (
              <>
                {(() => { const h = resultHeadline(batch.status, result); return <Alert type={h.type} showIcon title={h.text} />; })()}
                {batch.alreadyProcessed && <Alert type="info" showIcon title="This import had already been processed; nothing was run again." />}
                <Tiles tiles={resultTiles(result)} />
              </>
            ) : (
              preview && (
                <>
                  <Tiles tiles={previewTiles(preview)} />
                  <Alert type="info" showIcon title="Opted in by this import: 0. Importing can never opt anyone in." />
                  {preview.invalidRows + preview.duplicateRows > 0 && (
                    <Alert type="error" showIcon title={`${preview.invalidRows + preview.duplicateRows} row(s) have problems and will NOT be imported. Fix them in your file and upload it again, or continue with the valid rows only.`} />
                  )}
                </>
              )
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Segmented size="small" value={filter} onChange={(v) => setFilter(v as RowFilter)}
                options={[{ value: "problems", label: "Problems" }, { value: "warnings", label: "Warnings" }, { value: "create", label: "Create" }, { value: "update", label: "Update" }, { value: "skip", label: "Skip" }, { value: "all", label: "All rows" }]} />
              <span className="text-xs text-text-secondary">{shown.length} of {rows.length} rows</span>
            </div>
            <Table size="small" rowKey="line" columns={columns as any} dataSource={shown} scroll={{ x: "max-content", y: 320 }}
              pagination={{ pageSize: 50, hideOnSinglePage: true, showSizeChanger: false }}
              locale={{ emptyText: filter === "problems" ? "No problem rows." : "No rows in this view." }} />

            <div className="flex flex-wrap justify-end gap-2">
              {hasProblemRows(batch) && <Button onClick={() => download(E.errorReport(batch.id), "cartstacks-scale-subscriber-import-errors.csv")}>Download error report</Button>}
              {!finished && <Button disabled={busy} onClick={() => { void subscriberCsvService.discard(batch.id).catch(() => undefined); setBatch(null); }}>Upload a corrected file</Button>}
              {canRetry(batch) && <Button disabled={busy} loading={busy} onClick={() => run(() => subscriberCsvService.retry(batch.id), "Retry failed")}>Retry failed rows</Button>}
              {finished && <Button onClick={() => setBatch(null)}>Import another file</Button>}
              {canConfirm(batch) && (
                <Button type="primary" loading={busy} disabled={busy} onClick={() => run(() => subscriberCsvService.confirm(batch.id), "The import could not be completed")}>
                  Import {preview?.validRows.toLocaleString("en-US")} valid row{preview?.validRows === 1 ? "" : "s"}
                </Button>
              )}
              {finished && <Button type="primary" onClick={onClose}>Done</Button>}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
