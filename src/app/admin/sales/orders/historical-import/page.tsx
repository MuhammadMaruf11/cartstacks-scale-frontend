/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Button, Progress, Table, Tag, Upload } from "antd";
import toast from "react-hot-toast";
import { MdUpload } from "react-icons/md";
import { usePermissions } from "@/hooks/usePermissions";
import { useHistDefaults, useHistHistory, useHistPreview } from "@/hooks/useHistoricalOrderImport";
import { apiErrorBody } from "@/lib/apiError";
import {
  HIST_STATE_COLOR, HIST_STATE_LABEL, HistBatch, histState, HistPreview, HIST_FALLBACK_MAX_BYTES, buildHistoricalOptions, checkHistoricalFile,
  emptyOptionsForm, formatBytes, validateOptionsForm,
} from "@/lib/historicalOrderImport";
import GuidePanel from "./_components/GuidePanel";
import OptionsForm from "./_components/OptionsForm";
import BatchView from "./_components/BatchView";

// PHASE 08B: admin screen for the Phase 08A historical order import (orders.import, like every route behind it).
// Steps: describe the old system -> choose a file -> PREVIEW (nothing is imported) -> review -> explicit confirm -> progress -> results.
export default function HistoricalOrderImportPage() {
  const { hasPermission, isLoading: permLoading } = usePermissions();
  const canImport = hasPermission("orders.import");
  const [form, setForm] = useState(emptyOptionsForm);
  const [file, setFile] = useState<File | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [preview, setPreview] = useState<HistPreview | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const defaults = useHistDefaults(canImport);
  const history = useHistHistory(historyPage, canImport);
  const previewM = useHistPreview();
  const maxBytes = defaults.data?.limits.maxBytes ?? HIST_FALLBACK_MAX_BYTES;

  if (permLoading) return <div className="p-6 text-sm text-gray-500">Loading…</div>;
  if (!canImport) {
    return <div className="p-6"><Alert type="warning" showIcon title="You do not have permission to import historical orders (orders.import)." /></div>;
  }

  const chooseFile = (f: File) => {
    const err = checkHistoricalFile(f, maxBytes);
    if (err) { toast.error(err); return false; }
    setFile(f);
    setServerErrors([]);
    return false; // never auto-upload: the preview runs only when the button is pressed
  };

  const runPreview = async () => {
    setShowErrors(true);
    setServerErrors([]);
    if (validateOptionsForm(form).length) { toast.error("Please fix the highlighted settings first."); return; }
    if (!file) { toast.error("Choose a file first."); return; }
    if (previewM.isPending) return; // no double submission
    setUploadPct(0);
    try {
      const p = await previewM.mutateAsync({ file, options: buildHistoricalOptions(form, defaults.data), onUploadProgress: setUploadPct });
      setPreview(p);
      setActiveId(p.batch.id);
      setFile(null);
      toast.success(`Preview ready: ${p.summary.valid} ready, ${p.summary.invalid} invalid, ${p.summary.duplicate} duplicate. Nothing has been imported yet.`);
    } catch (err: any) {
      // the server lists every invalid option / file problem in `errors`; show them next to the form
      const body = apiErrorBody(err);
      if (Array.isArray(body?.errors)) setServerErrors(body.errors.map(String).slice(0, 20));
    }
  };

  const open = (id: string | null) => {
    setActiveId(id);
    if (!id || preview?.batch.id !== id) setPreview(null);
  };

  const busy = previewM.isPending;
  const ready = !!file && validateOptionsForm(form).length === 0;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Historical Order Import</h1>
          <p className="text-sm text-gray-500">Bring the order history of an older shop into CartStacks Scale as read-only records. Nothing is imported until you have reviewed the preview and confirmed.</p>
        </div>
        <Link href="/admin/sales/orders"><Button>Back to All Orders</Button></Link>
      </div>

      <GuidePanel defaults={defaults.data} />
      {defaults.isError && <Alert type="warning" showIcon title="The server defaults (column and status names, limits) could not be loaded. You can still upload; the server applies its defaults." />}

      <div className="rounded border p-4 space-y-4">
        <h2 className="m-0 text-base font-semibold">1. Describe the old system and choose the file</h2>
        <OptionsForm value={form} onChange={setForm} defaults={defaults.data} disabled={busy} showErrors={showErrors} />
        {serverErrors.length > 0 && <Alert type="error" showIcon title="The server could not use these settings or this file" description={<ul className="m-0 list-disc pl-5">{serverErrors.map((e) => <li key={e}>{e}</li>)}</ul>} />}
        <div className="flex flex-wrap items-center gap-3">
          <Upload accept=".json,.ndjson,.jsonl,application/json" showUploadList={false} beforeUpload={chooseFile} disabled={busy} maxCount={1}>
            <Button icon={<MdUpload />} disabled={busy}>{file ? "Choose another file" : "Choose file (.json / .ndjson)"}</Button>
          </Upload>
          {file && <span className="text-sm"><b>{file.name}</b> <span className="text-gray-500">({formatBytes(file.size)})</span></span>}
          <Button type="primary" disabled={!ready || busy} loading={busy} onClick={runPreview}>Check file (preview only)</Button>
          {busy && <Button danger onClick={() => previewM.cancel()}>Cancel</Button>}
        </div>
        {busy && (
          <div>
            <Progress percent={uploadPct} status="active" format={(p) => (p === 100 ? "Checking every order…" : `${p}%`)} />
            <div className="text-xs text-gray-500">Large files take a while to validate. This page stays usable; nothing is imported by this step.</div>
          </div>
        )}
        <div className="text-xs text-gray-500">Maximum file size on this server: {formatBytes(maxBytes)}. The file is only read by the server; this page does not open or process it.</div>
      </div>

      {activeId && <BatchView key={activeId} batchId={activeId} preview={preview} onClose={() => open(null)} />}

      <div className="rounded border p-4">
        <h3 className="font-semibold mb-2">Previous imports</h3>
        {history.isError && <Alert type="error" showIcon className="!mb-2" title="Could not load the import history." />}
        <Table
          size="small" rowKey="id" loading={history.isLoading} dataSource={history.data?.items ?? []} scroll={{ x: 840 }}
          locale={{ emptyText: "No historical imports yet. Download a sample above to try the workflow." }}
          pagination={{ current: historyPage, pageSize: 10, total: history.data?.total ?? 0, onChange: setHistoryPage, hideOnSinglePage: true, showSizeChanger: false }}
          columns={[
            { title: "File", dataIndex: "fileName", ellipsis: true },
            { title: "Source", dataIndex: "source", width: 130, ellipsis: true },
            { title: "Status", width: 190, render: (_: any, b: HistBatch) => { const st = histState(b); return <Tag color={HIST_STATE_COLOR[st]}>{HIST_STATE_LABEL[st]}</Tag>; } },
            { title: "Rows", dataIndex: "totalRows", width: 70 },
            { title: "Imported", dataIndex: "importedRows", width: 80 },
            { title: "Pending", width: 75, render: (_: any, b: HistBatch) => (b.status === "CANCELLED" || b.status === "COMPLETED" ? "-" : Math.max(b.validRows, 0)) },
            { title: "Failed", dataIndex: "failedRows", width: 70 },
            { title: "Duplicate", dataIndex: "duplicateRows", width: 85 },
            { title: "Invalid", dataIndex: "invalidRows", width: 70 },
            { title: "Date", dataIndex: "createdAt", width: 160, render: (v: string) => new Date(v).toLocaleString() },
            { title: "", width: 80, render: (_: any, b: HistBatch) => <Button size="small" onClick={() => { setPreview(null); setActiveId(b.id); }}>Open</Button> },
          ] as any}
        />
      </div>
    </div>
  );
}
