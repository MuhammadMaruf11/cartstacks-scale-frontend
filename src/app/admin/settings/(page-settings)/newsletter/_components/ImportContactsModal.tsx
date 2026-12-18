/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Alert, Button, Checkbox, Input, Modal, Table, Tag, Upload } from "antd";
import * as XLSX from "xlsx";
import toast from "react-hot-toast";
import { useImportCommit, useImportPreview } from "@/hooks/useNewsletter";
import { importConsentError, quickImportConsentPayload } from "@/lib/newsletterConsent";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 5000;
const ALLOWED = /\.(csv|xlsx)$/i;

type Row = { name?: string; email?: string; phone?: string };
const HEADERS: Record<string, keyof Row> = { name: "name", "full name": "name", email: "email", "e-mail": "email", "email address": "email", phone: "phone", mobile: "phone", "phone number": "phone", "mobile number": "phone" };

// The browser parses the file and sends plain JSON rows; the server re-validates every value and never
// receives a spreadsheet. Cell VALUES are read as text (formulas are never evaluated or kept).
async function parseFile(file: File): Promise<Row[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellFormula: false, cellHTML: false, cellStyles: false, sheetRows: MAX_ROWS + 2 });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
  return raw.map((r) => {
    const out: Row = {};
    for (const [k, v] of Object.entries(r)) {
      const field = HEADERS[k.trim().toLowerCase()];
      if (field) out[field] = String(v ?? "");
    }
    return out;
  });
}

// `canManageConsent` = the user holds newsletter.manage_consent. Without it the consent box is not offered and consent is never sent
// (the server enforces the same rule on preview and commit).
export default function ImportContactsModal({ open, onClose, canManageConsent = false }: { open: boolean; onClose: () => void; canManageConsent?: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [fileName, setFileName] = useState("");
  // Consent is NEVER assumed for a file. Unticked (default) = contacts are saved but not sent marketing messages.
  const [confirmed, setConfirmed] = useState(false);
  const [note, setNote] = useState("");
  const preview = useImportPreview();
  const commit = useImportCommit();
  const result = preview.data;

  const reset = () => {
    setRows([]);
    setFileName("");
    setConfirmed(false);
    setNote("");
    preview.reset();
    commit.reset();
  };
  const wantsConsent = canManageConsent && confirmed;
  const consentError = importConsentError(wantsConsent, note);
  const consent = quickImportConsentPayload(canManageConsent, confirmed, note);
  // re-check the file whenever the admin changes the consent statement, so the preview numbers stay truthful
  const recheck = (next: { confirmed: boolean; note: string }) => {
    if (!rows.length || importConsentError(canManageConsent && next.confirmed, next.note)) return;
    preview.mutate({ rows, consent: quickImportConsentPayload(canManageConsent, next.confirmed, next.note) });
  };
  const close = () => {
    reset();
    onClose();
  };

  const onFile = async (file: File) => {
    if (!ALLOWED.test(file.name)) return toast.error("Upload a .csv or .xlsx file"), false;
    if (file.size > MAX_BYTES) return toast.error("The file must be 2 MB or smaller"), false;
    try {
      const parsed = await parseFile(file);
      if (parsed.length === 0) return toast.error("No rows found. Use the columns Name, Email, Phone."), false;
      if (parsed.length > MAX_ROWS) return toast.error(`At most ${MAX_ROWS} rows per file`), false;
      setRows(parsed);
      setFileName(file.name);
      preview.mutate({ rows: parsed, consent });
    } catch {
      toast.error("This file could not be read");
    }
    return false; // never auto-upload
  };

  return (
    <Modal open={open} onCancel={close} title="Import contacts (CSV or XLSX)" width={820} destroyOnHidden
      footer={[
        <Button key="c" onClick={close}>Close</Button>,
        <Button key="i" type="primary" disabled={!result || result.summary.valid === 0 || commit.isSuccess || !!consentError} loading={commit.isPending}
          onClick={() => commit.mutate({ rows, consent })}>
          Import {result?.summary.valid ?? 0} valid row{result?.summary.valid === 1 ? "" : "s"}
        </Button>,
      ]}>
      <div className="space-y-3">
        <p className="text-sm text-text-secondary">Columns: <b>Name</b>, <b>Email</b>, <b>Phone</b> (first row = headers). Each row needs an email or a phone. Max 2 MB / {MAX_ROWS} rows. Existing contacts are never overwritten, only completed.</p>
        {!canManageConsent && (
          <p className="rounded-lg border border-border p-3 text-xs text-text-secondary">
            Contacts are saved <b>without</b> marketing consent and will not receive marketing messages. Recording consent for a list needs the <b>Manage consent</b> permission.
          </p>
        )}
        {canManageConsent && (
        <div className="rounded-lg border border-border p-3 space-y-2">
          <Checkbox checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); recheck({ confirmed: e.target.checked, note }); }}>
            <span className="text-sm font-medium">I confirm everyone in this file agreed to receive marketing messages from us</span>
          </Checkbox>
          {confirmed ? (
            <>
              <Input.TextArea rows={2} maxLength={300} showCount value={note} status={consentError ? "error" : undefined}
                aria-label="Where the list came from and how consent was collected"
                placeholder="Where did this list come from and how was consent collected? e.g. Expo opt-in sheets, 2 Oct 2026"
                onChange={(e) => setNote(e.target.value)} onBlur={() => recheck({ confirmed, note })} />
              {consentError && <p className="text-xs text-red-600">{consentError}</p>}
              <p className="text-xs text-text-secondary">This statement is saved as the consent evidence for these contacts (with your name and the time). Anyone who already unsubscribed is never re-subscribed by an import.</p>
            </>
          ) : (
            <p className="text-xs text-text-secondary">Not ticked: contacts are saved but will <b>not</b> receive marketing messages until you record their consent.</p>
          )}
        </div>
        )}
        <Upload.Dragger accept=".csv,.xlsx" maxCount={1} showUploadList={false} beforeUpload={onFile}>
          <p className="py-3">{fileName ? `Selected: ${fileName}` : "Click or drop a CSV / XLSX file here"}</p>
        </Upload.Dragger>
        {preview.isPending && <p>Checking rows…</p>}
        {result && (
          <>
            <Alert type={result.summary.invalid ? "warning" : "success"} showIcon
              title={`${result.summary.valid} valid · ${result.summary.invalid} invalid · ${result.summary.duplicatesInFile} duplicate in file · ${result.summary.alreadyExisting} already in your contacts`} />
            <Alert type="info" showIcon
              title={`${result.summary.willBeOptedIn} will be opted in · ${result.summary.withoutConsent} new contact${result.summary.withoutConsent === 1 ? "" : "s"} will have no consent${result.summary.suppressed ? ` · ${result.summary.suppressed} previously unsubscribed (will stay unsubscribed)` : ""}`} />
            {commit.data && <Alert type="success" showIcon title={`Done: ${commit.data.created} added, ${commit.data.updated} updated, ${commit.data.invalid + commit.data.duplicates} skipped${commit.data.optedIn ? `, ${commit.data.optedIn} opted in` : ""}${commit.data.suppressedBlocked ? `, ${commit.data.suppressedBlocked} left unsubscribed` : ""}`} />}
            <Table size="small" rowKey="row" scroll={{ x: "max-content", y: 280 }} dataSource={result.rows} pagination={false}
              columns={[
                { title: "#", dataIndex: "row", width: 50 },
                { title: "Name", dataIndex: "name", render: (v: string) => v || "—" },
                { title: "Email", dataIndex: "email", render: (v: string) => v || "—" },
                { title: "Phone", dataIndex: "phone", render: (v: string) => v || "—" },
                { title: "Result", render: (_: any, r: any) => r.errors.length ? <Tag color="red">{r.errors.join(", ")}</Tag> : r.duplicateInFile ? <Tag color="orange">Duplicate in file</Tag> : r.suppressed ? <Tag color="red">Unsubscribed (stays unsubscribed)</Tag> : r.existing ? <Tag>Exists (will be completed)</Tag> : <Tag color="green">New</Tag> },
              ]} />
          </>
        )}
      </div>
    </Modal>
  );
}
