/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button, Checkbox, Modal, Popconfirm, Progress, Segmented, Table, Tag } from "antd";
import toast from "react-hot-toast";
import { MdRefresh } from "react-icons/md";
import { useHistBatch, useHistDiscard, useHistRetryRow, useHistRows, useHistRun } from "@/hooks/useHistoricalOrderImport";
import {
  HIST_LEDGER_LABEL, HIST_ROW_COLOR, HIST_ROW_FILTERS, HIST_ROW_LABEL, HIST_STATE_COLOR, HIST_STATE_LABEL,
  HistBatch, HistPreview, HistRow, HistRowFilter, formatBytes, formatMoney, histActions, histPending, histProgress, histRecoveryActions, histState, histStateNotice, rowRetryState, totalWarnings, warningSummary,
} from "@/lib/historicalOrderImport";
import { apiErrorMessage } from "@/lib/apiError";

const GUARANTEES = [
  "No stock is deducted or restored, now or later.",
  "No customer e-mail or notification is sent.",
  "No payment is processed and no courier is booked.",
  "Existing orders are never overwritten; duplicates are skipped.",
];

function LedgerNotice({ preview }: { preview: HistPreview | null }) {
  const l = preview?.summary.paymentLedger;
  if (!l) {
    return (
      <Alert type="info" showIcon title="Payment ledger records"
        description="This batch was opened from the history, so its upload options are not shown here. The “Payment ledger” column below states, for each order, whether ledger records will be created. To see the whole summary, upload the file again." />
    );
  }
  return l.enabled ? (
    <Alert type="warning" showIcon title={`Payment ledger records WILL be created: ${l.recordsToCreate} record(s) for ${l.ordersWithRecords} order(s)`}
      description={<>
        {l.note}
        {l.ordersWithoutPaymentData ? <div className="mt-1">{l.ordersWithoutPaymentData} ready order(s) have no payment data in the file and get no ledger records.</div> : null}
      </>} />
  ) : (
    <Alert type="success" showIcon title="No payment ledger records will be created" description={l.note} />
  );
}

export default function BatchView({ batchId, preview, onClose }: { batchId: string; preview: HistPreview | null; onClose: () => void }) {
  const [filter, setFilter] = useState<HistRowFilter>("ALL");
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [live, setLive] = useState<HistBatch | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discardUnderstood, setDiscardUnderstood] = useState(false);

  const q = useHistBatch(batchId);
  const rowsQ = useHistRows(batchId, filter === "ALL" ? "" : filter, page);
  const discard = useHistDiscard();
  const retryRow = useHistRetryRow();
  const run = useHistRun((b) => setLive(b));

  // while a run is in flight the latest per-call snapshot is shown; afterwards the (refreshed) server read
  const batch: HistBatch | undefined = run.isPending && live && live.id === batchId ? live : q.data;
  // warn before leaving the page in the middle of an import (the server keeps going safely; the batch can be continued)
  useEffect(() => {
    if (!run.isPending) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [run.isPending]);

  if (q.isError && !batch) return <Alert type="error" showIcon title={apiErrorMessage(q.error, "Could not load this batch")} action={<Button size="small" onClick={onClose}>Close</Button>} />;
  if (!batch) return <div className="rounded border p-4 text-sm text-gray-500">Loading batch…</div>;

  const actions = histActions(batch);
  const rec = histRecoveryActions(batch);
  const state = histState(batch);
  const notice = histStateNotice(batch);
  const hasRecovery = !!batch.recovery;
  // with the server's recovery info, its flags decide; an older server falls back to the 08B rules
  const canRetryAll = hasRecovery ? rec.canRetryAll : actions.canRetry;
  const canDiscard = hasRecovery ? rec.canDiscard : actions.canDiscard;
  const busyRun = run.isPending || retryRow.isPending;
  const pending = histPending(batch);
  const previewed = batch.status === "PREVIEWED";
  const sum = preview && preview.batch.id === batch.id ? preview : null;

  const execute = async (kind: "confirm" | "retry" | "resume") => {
    setConfirmOpen(false);
    setUnderstood(false);
    setLive(batch);
    const r = await run.mutateAsync({ id: batch.id, kind }).catch(() => null);
    if (r) {
      const b = r.batch;
      if (r.stopped) toast("Stopped. Press Resume to import the remaining orders.");
      else if (b.failedRows > 0) toast.error(`Finished with errors: ${b.importedRows} imported, ${b.failedRows} failed.`);
      else toast.success(`Finished: ${b.importedRows} order(s) imported.`);
    }
  };

  const columns: any[] = [
    { title: "Row", dataIndex: "rowNumber", width: 60 },
    { title: "Legacy id", dataIndex: "legacyOrderId", width: 110, ellipsis: true, render: (v: string | null) => v ?? "-" },
    {
      title: "Order", width: 130,
      render: (_: any, r: HistRow) => (r.orderId ? <Link href={`/admin/sales/orders/${r.orderId}`}>{r.orderNumber ?? "Open"}</Link> : r.orderNumber ?? "-"),
    },
    { title: "Original date", dataIndex: "originalDate", width: 120, render: (v: string | null) => (v ? new Date(v).toLocaleDateString() : "-") },
    {
      title: "Status", width: 170,
      render: (_: any, r: HistRow) => (r.legacyStatus || r.mappedStatus ? <span className="text-xs">{r.legacyStatus ?? "?"} → <b>{r.mappedStatus ?? "?"}</b></span> : "-"),
    },
    { title: "Items", dataIndex: "itemCount", width: 60, render: (v: number | null) => v ?? "-" },
    { title: "Total", dataIndex: "total", width: 90, render: (v: number | null) => formatMoney(v) },
    {
      title: "Payment ledger", width: 170,
      render: (_: any, r: HistRow) => (r.paymentLedger ? <Tag color={r.paymentLedger === "WILL_RECORD" ? "orange" : "default"}>{HIST_LEDGER_LABEL[r.paymentLedger]}</Tag> : "-"),
    },
    { title: "Result", dataIndex: "status", width: 100, render: (v: string) => <Tag color={HIST_ROW_COLOR[v]}>{HIST_ROW_LABEL[v] ?? v}</Tag> },
    {
      title: "Messages",
      render: (_: any, r: HistRow) => (
        <div className="text-xs">
          {r.status === "FAILED" && r.attempts > 0 && <div className="text-gray-500">Failed attempts: {r.attempts}</div>}
          {(r.errors ?? []).map((e, i) => <div key={`e${i}`} className="text-red-600">{e}</div>)}
          {(r.warnings ?? []).map((w, i) => <div key={`w${i}`} className="text-orange-600">⚠ {w.message}</div>)}
          {!(r.errors?.length) && !(r.warnings?.length) && "-"}
        </div>
      ),
    },
    ...(batch.status === "PREVIEWED" ? [] : [{
      title: "Recovery", width: 130, fixed: "right" as const,
      render: (_: any, r: HistRow) => {
        if (r.status !== "FAILED") return "-";
        const st = rowRetryState(r, batch);
        return st.allowed ? (
          <Button size="small" loading={retryRow.isPending && retryRow.variables?.rowId === r.id} disabled={busyRun}
            onClick={() => retryRow.mutate({ id: batch.id, rowId: r.id })}>Retry row</Button>
        ) : <span className="text-xs text-gray-500">{st.reason ?? "Not available now"}</span>;
      },
    }]),
  ];

  const warnTotal = totalWarnings(sum?.summary.warningCounts);

  return (
    <div className="rounded border p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <b>{batch.fileName}</b>
          <Tag color={HIST_STATE_COLOR[state]}>{HIST_STATE_LABEL[state]}</Tag>
          <span className="text-xs text-gray-500">{batch.source} · {formatBytes(batch.fileSize)} · {new Date(batch.createdAt).toLocaleString()}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={<MdRefresh />} loading={q.isFetching && !busyRun} disabled={busyRun} onClick={() => { q.refetch(); rowsQ.refetch(); }}>Refresh</Button>
          {(hasRecovery ? rec.canConfirm : actions.canConfirm) && <Button type="primary" disabled={busyRun} onClick={() => setConfirmOpen(true)}>Review &amp; import {batch.validRows} order(s)</Button>}
          {rec.canResume && <Button type="primary" loading={run.isPending} disabled={busyRun} onClick={() => execute("resume")}>Resume import ({pending} waiting)</Button>}
          {!hasRecovery && actions.canContinue && <Button type="primary" loading={run.isPending} disabled={busyRun} onClick={() => execute("confirm")}>Continue import</Button>}
          {canRetryAll && <Button loading={run.isPending} disabled={busyRun} onClick={() => execute("retry")}>Retry all {batch.failedRows} failed</Button>}
          {run.isPending && <Button danger onClick={() => run.requestStop()}>Stop after this step</Button>}
          {canDiscard && !rec.discardNeedsConfirmation && (
            <Popconfirm title="Discard this preview?" description="Nothing has been imported. The preview is closed and can no longer be confirmed." okText="Discard" onConfirm={async () => { await discard.mutateAsync(batch.id).catch(() => null); onClose(); }}>
              <Button danger disabled={busyRun} loading={discard.isPending}>Discard</Button>
            </Popconfirm>
          )}
          {canDiscard && rec.discardNeedsConfirmation && <Button danger disabled={busyRun} onClick={() => setDiscardOpen(true)}>Discard…</Button>}
          <Button onClick={onClose} disabled={run.isPending}>Close</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Tag>{batch.totalRows} rows</Tag>
        <Tag color="green">{previewed ? "Ready" : "Pending"} {batch.validRows}</Tag>
        <Tag color="red">Invalid {batch.invalidRows}</Tag>
        <Tag>Duplicate {batch.duplicateRows}</Tag>
        {!previewed && <><Tag color="green">Imported {batch.importedRows}</Tag><Tag color="volcano">Failed {batch.failedRows}</Tag></>}
        {sum && <Tag color={warnTotal ? "orange" : "default"}>Warnings {warnTotal}</Tag>}
      </div>

      {sum?.sameFileAlreadyUploaded && (
        <Alert type="warning" showIcon title={`This exact file was already uploaded before (${sum.sameFileAlreadyUploaded.status}, ${new Date(sum.sameFileAlreadyUploaded.at).toLocaleString()}). Orders already imported will show as duplicates and be skipped.`} />
      )}
      {previewed && <LedgerNotice preview={sum} />}
      {previewed && batch.invalidRows > 0 && <Alert type="error" showIcon title={`${batch.invalidRows} invalid order(s) will NOT be imported. Fix them in the file and upload again; the rest can be imported now.`} />}
      {previewed && batch.validRows === 0 && <Alert type="warning" showIcon title="No order in this file is ready to import." />}

      {(run.isPending || batch.status === "PROCESSING") && (
        <div>
          <Progress percent={batch.recovery?.progressPercent ?? histProgress(batch)} status={state === "INTERRUPTED" && !run.isPending ? "exception" : "active"} />
          <div className="text-xs text-gray-500">
            {run.isPending ? "Importing in small steps. You can keep this page open; do not press the buttons again." : `${pending} order(s) are waiting.`}
          </div>
        </div>
      )}
      {notice && !run.isPending && <Alert type={notice.type} showIcon title={notice.message} description={notice.detail} />}
      {!run.isPending && state === "INTERRUPTED" && !rec.canResume && rec.blocked.resume && <Alert type="info" showIcon title={rec.blocked.resume} />}
      {!run.isPending && (state === "PARTIALLY_COMPLETED" || state === "FAILED") && !canRetryAll && rec.blocked.retryFailed && <Alert type="info" showIcon title={rec.blocked.retryFailed} />}

      {sum && (
        <div className="grid gap-3 md:grid-cols-3 text-sm">
          <div className="rounded border p-3">
            <b>Items</b>
            <div>Matched to current products: {sum.summary.lines.matched}</div>
            <div>Product no longer exists (kept with original details): {sum.summary.lines.unmatched}</div>
            <div>Ambiguous SKU (kept with original details): {sum.summary.lines.ambiguous}</div>
          </div>
          <div className="rounded border p-3">
            <b>Customers</b>
            {sum.summary.customerLinks.mode === "EMAIL"
              ? <><div>Linked to an existing account: {sum.summary.customerLinks.linkable}</div><div>No single match: {sum.summary.customerLinks.withoutMatch}</div><div>No e-mail in file: {sum.summary.customerLinks.withoutEmail}</div></>
              : <div>Not linked (option off). Details stay on each order.</div>}
          </div>
          <div className="rounded border p-3">
            <b>Warnings by kind</b>
            {warningSummary(sum.summary.warningCounts).length === 0 ? <div>None</div> : warningSummary(sum.summary.warningCounts).map((w) => <div key={w.code}><code>{w.code}</code>: {w.count}</div>)}
          </div>
          <div className="rounded border p-3 md:col-span-3">
            <b>How statuses were understood</b>
            <div className="mt-1 flex flex-wrap gap-1">
              {sum.summary.statusMapping.map((s, i) => <Tag key={`o${i}`}>{s.legacy ?? "(none)"} → {s.mapped} ({s.count})</Tag>)}
              {sum.summary.paymentStatusMapping.map((s, i) => <Tag key={`p${i}`} color="blue">payment: {s.legacy ?? "(none)"} → {s.mapped} ({s.count})</Tag>)}
            </div>
          </div>
        </div>
      )}

      <div>
        <Segmented
          value={filter} onChange={(v) => { setFilter(v as HistRowFilter); setPage(1); }}
          options={HIST_ROW_FILTERS.filter((f) => previewed ? ["ALL", "VALID", "INVALID", "DUPLICATE"].includes(f) : true).map((f) => ({ value: f, label: f === "ALL" ? "All" : HIST_ROW_LABEL[f] }))}
        />
        {rowsQ.isError && <Alert className="!mt-2" type="error" showIcon title={apiErrorMessage(rowsQ.error, "Could not load the rows")} />}
        <Table
          className="mt-2" size="small" rowKey="id" columns={columns} scroll={{ x: 1100 }}
          loading={rowsQ.isLoading || rowsQ.isFetching} dataSource={rowsQ.data?.items ?? []}
          locale={{ emptyText: "No rows for this filter." }}
          pagination={{ current: page, pageSize: 50, total: rowsQ.data?.total ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        />
        <div className="text-xs text-gray-500 mt-1">Customer names, phone numbers, e-mails and addresses are not shown here.</div>
      </div>

      <Modal
        open={discardOpen} title="Discard this import?" okText="Discard import" cancelText="Back" okType="danger"
        okButtonProps={{ disabled: !discardUnderstood, loading: discard.isPending }} cancelButtonProps={{ disabled: discard.isPending }}
        mask={{ closable: false }} destroyOnHidden
        onCancel={() => { if (!discard.isPending) { setDiscardOpen(false); setDiscardUnderstood(false); } }}
        onOk={async () => {
          const ok = await discard.mutateAsync({ id: batch.id, confirm: true }).then(() => true, () => false);
          if (ok) { setDiscardOpen(false); setDiscardUnderstood(false); toast.success("Import discarded."); onClose(); }
        }}
      >
        <div className="space-y-3 text-sm">
          <div><b>{batch.importedRows}</b> order(s) were already imported and <b>{pending}</b> are still waiting{batch.failedRows > 0 ? <>; <b>{batch.failedRows}</b> failed</> : null}.</div>
          <ul className="m-0 list-disc pl-5 text-gray-600">
            <li>Orders already imported are kept as read-only history; they are not deleted.</li>
            <li>The waiting rows will never be imported from this batch. This cannot be undone; upload the file again to import them.</li>
            <li>No stock, payment, e-mail or courier action is taken.</li>
          </ul>
          <Checkbox checked={discardUnderstood} onChange={(e) => setDiscardUnderstood(e.target.checked)}>I understand that the remaining rows will be abandoned.</Checkbox>
        </div>
      </Modal>

      <Modal
        open={confirmOpen} title="Import historical orders?" okText={`Import ${batch.validRows} order(s)`} cancelText="Back"
        okButtonProps={{ disabled: !understood || run.isPending, loading: run.isPending }} cancelButtonProps={{ disabled: run.isPending }}
        onOk={() => execute("confirm")} onCancel={() => { if (!run.isPending) { setConfirmOpen(false); setUnderstood(false); } }} mask={{ closable: false }} destroyOnHidden
      >
        <div className="space-y-3 text-sm">
          <div><b>{batch.validRows}</b> order(s) will be imported with their original dates, statuses and amounts.{" "}
            {(batch.invalidRows + batch.duplicateRows) > 0 && <>{batch.invalidRows} invalid and {batch.duplicateRows} duplicate row(s) will be skipped.</>}</div>
          <LedgerNotice preview={sum} />
          <ul className="m-0 list-disc pl-5 text-gray-600">{GUARANTEES.map((g) => <li key={g}>{g}</li>)}</ul>
          <Checkbox checked={understood} onChange={(e) => setUnderstood(e.target.checked)}>
            I understand that imported orders become read-only history and cannot be edited or deleted afterwards.
          </Checkbox>
        </div>
      </Modal>
    </div>
  );
}
