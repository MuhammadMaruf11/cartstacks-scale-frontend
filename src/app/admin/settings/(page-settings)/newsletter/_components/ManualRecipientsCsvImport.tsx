/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Alert, Button, Input, Modal, Table, Tag, Upload } from "antd";
import * as XLSX from "xlsx";
import toast from "react-hot-toast";
import { useManualImportCommit, useManualImportPreview, type ManualImportRow } from "@/hooks/useNewsletterSources";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 5000;
const FIELD: Record<string, keyof ManualImportRow> = { email: "email", "e-mail": "email", "email address": "email", name: "name", "full name": "name", notes: "notes", note: "notes" };

// Same approach as the subscriber import: the browser parses the CSV and sends plain JSON rows, the server re-validates
// every value. Cell values are read as text (formulas are never evaluated). A first row without recognised headers is
// treated as data, so a plain one-column list of addresses works too.
export async function parseManualCsv(file: File): Promise<ManualImportRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellFormula: false, cellHTML: false, cellStyles: false, sheetRows: MAX_ROWS + 2 });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false }).filter((r) => r.some((c) => String(c ?? "").trim() !== ""));
  if (!grid.length) return [];
  const first = grid[0].map((c) => FIELD[String(c ?? "").trim().toLowerCase()]);
  const hasHeader = first.some(Boolean);
  const cols: (keyof ManualImportRow | undefined)[] = hasHeader ? first : ["email"];
  return (hasHeader ? grid.slice(1) : grid).map((r) => {
    const out: ManualImportRow = {};
    cols.forEach((f, i) => { if (f) out[f] = String(r[i] ?? ""); });
    return out;
  });
}

export default function ManualRecipientsCsvImport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<ManualImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const preview = useManualImportPreview();
  const commit = useManualImportCommit();
  const result = preview.data;

  const close = () => { setRows([]); setFileName(""); setSourceLabel(""); preview.reset(); commit.reset(); onClose(); };

  const onFile = async (file: File) => {
    if (!/\.csv$/i.test(file.name)) return toast.error("Upload a .csv file"), false;
    if (file.size > MAX_BYTES) return toast.error("The file must be 2 MB or smaller"), false;
    try {
      const parsed = await parseManualCsv(file);
      if (parsed.length === 0) return toast.error("No rows found. Use a column named Email."), false;
      if (parsed.length > MAX_ROWS) return toast.error(`At most ${MAX_ROWS} rows per file`), false;
      commit.reset();
      setRows(parsed);
      setFileName(file.name);
      preview.mutate({ rows: parsed });
    } catch {
      toast.error("This file could not be read");
    }
    return false; // never auto-upload
  };

  return (
    <Modal open={open} onCancel={close} title="Import emails from CSV" width={780} destroyOnHidden
      footer={[
        <Button key="c" onClick={close}>Close</Button>,
        <Button key="i" type="primary" disabled={!result || result.summary.willImport === 0 || commit.isSuccess} loading={commit.isPending}
          onClick={() => commit.mutate({ rows, sourceLabel: sourceLabel.trim() || undefined })}>
          Import {result?.summary.willImport ?? 0} new address{result?.summary.willImport === 1 ? "" : "es"}
        </Button>,
      ]}>
      <div className="space-y-3">
        <p className="text-sm text-text-secondary">CSV columns: <b>Email</b> (required), <b>Name</b>, <b>Notes</b> (optional). First row = headers; a plain list of addresses also works. Max 2 MB / {MAX_ROWS} rows.</p>
        <Alert type="info" showIcon title="Importing a file is not consent." description="Imported addresses are saved without marketing consent and are not emailed until you record how and when each person agreed (Record consent). Anyone who unsubscribed stays excluded." />
        <Input placeholder="Source label (optional), e.g. Expo list Oct 2026" maxLength={120} value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)} />
        <Upload.Dragger accept=".csv" maxCount={1} showUploadList={false} beforeUpload={onFile}>
          <p className="py-3">{fileName ? `Selected: ${fileName}` : "Click or drop a CSV file here"}</p>
        </Upload.Dragger>
        {preview.isPending && <p>Checking rows…</p>}
        {result && (
          <>
            <Alert type={result.summary.invalid ? "warning" : "success"} showIcon
              title={`${result.summary.willImport} new · ${result.summary.invalid} invalid · ${result.summary.duplicatesInFile} duplicate in file · ${result.summary.alreadyExisting} already in the manual list`} />
            {result.summary.suppressed > 0 && <Alert type="warning" showIcon title={`${result.summary.suppressed} address(es) previously unsubscribed: they will be saved but never receive marketing.`} />}
            {commit.data && (
              <Alert type="success" showIcon
                title={`Done: ${commit.data.imported} imported, ${commit.data.skipped} skipped (${commit.data.invalid} invalid, ${commit.data.duplicatesInFile} duplicate in file, ${commit.data.alreadyExisting} already existing${commit.data.skippedConcurrent ? `, ${commit.data.skippedConcurrent} added meanwhile` : ""})`} />
            )}
            <Table size="small" rowKey="row" scroll={{ x: "max-content", y: 280 }} dataSource={result.rows} pagination={false}
              columns={[
                { title: "Row", dataIndex: "row", width: 60 },
                { title: "Email", dataIndex: "email", render: (v: string) => v || "—" },
                { title: "Name", dataIndex: "name", render: (v: string | null) => v || "—" },
                { title: "Result", render: (_: any, r: any) =>
                  r.errors.length ? <Tag color="red">{r.errors.join(", ")}</Tag>
                  : r.duplicateInFile ? <Tag color="orange">Duplicate in file</Tag>
                  : r.existing ? <Tag>Already in manual list</Tag>
                  : r.suppressed ? <Tag color="red">Unsubscribed (stays excluded)</Tag>
                  : <Tag color="green">New (no consent yet)</Tag> },
              ]} />
          </>
        )}
      </div>
    </Modal>
  );
}
