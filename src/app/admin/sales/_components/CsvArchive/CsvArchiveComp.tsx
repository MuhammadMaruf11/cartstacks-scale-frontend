"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { Alert, Button, Card, Checkbox, Input, Modal, Select, Segmented, Table, Tag } from "antd";
import toast from "react-hot-toast";
import { MdDownload, MdRefresh } from "react-icons/md";
import { usePermissions } from "@/hooks/usePermissions";
import { useArchiveDetail, useArchiveList, useArchiveOrders, useArchiveOverview, useArchivePreview, useCreateArchive } from "@/hooks/useCsvArchive";
import VerificationPanel, { VerificationStatusTag, VerifyRowButton } from "@/components/admin/archive-verification/VerificationPanel";
import { csvVerifyEligibility } from "@/lib/archiveVerification";
import { csvArchiveService } from "@/services/csvArchiveService";
import { apiErrorMessage } from "@/lib/apiError";
import {
  ArchiveForm, ArchivePreview, ArchiveSummary, MAX_SELECTED_ORDERS, PickerOrder, buildSelection, describeSelection, emptyArchiveForm, formatBytes,
  isValidArchiveCode, previewConfirmable, selectionLabel, validateArchiveForm,
} from "@/lib/csvArchive";

// PHASE 09A: order CSV archive. EXPORT ONLY: generating an archive never changes, deletes or offloads an order, and never touches
// stock, payments, invoices or customers. Steps: choose what to archive -> review (server preview) -> confirm -> generate -> download.
const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleString() : "-");
const ENTITY_LABEL: Record<string, string> = { orders: "Orders", order_items: "Order items", payments: "Payments (incl. refunds)", invoices: "Invoices" };

export default function CsvArchiveComp() {
  const { hasPermission, isLoading: permLoading } = usePermissions();
  const can = hasPermission("orders.csv_archive");
  const [form, setForm] = useState<ArchiveForm>(emptyArchiveForm);
  const [showErrors, setShowErrors] = useState(false);
  const [preview, setPreview] = useState<ArchivePreview | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [created, setCreated] = useState<{ code: string; bytes: number; manifest: any } | null>(null);
  const [listPage, setListPage] = useState(1);
  const [pick, setPick] = useState({ page: 1, search: "", status: "", from: "", to: "" });
  const [downloading, setDownloading] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState<string | null>(null); // PHASE 09CC: archive whose verification dialog is open

  const overview = useArchiveOverview(can);
  const list = useArchiveList(listPage, can);
  const orders = useArchiveOrders({ page: pick.page, limit: 25, ...(pick.search ? { search: pick.search } : {}), ...(pick.status ? { status: pick.status } : {}), ...(pick.from ? { createdFrom: pick.from } : {}), ...(pick.to ? { createdTo: pick.to } : {}) }, can && form.mode === "SELECTED");
  const previewM = useArchivePreview();
  const createM = useCreateArchive();

  // leaving the page mid-generation does not stop the server, but warn so the admin does not lose the result
  useEffect(() => {
    if (!createM.isPending) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [createM.isPending]);

  if (permLoading) return <div className="p-6 text-sm text-gray-500">Loading…</div>;
  if (!can) return <div className="p-6"><Alert type="warning" showIcon title="You do not have permission to create or download CSV archives (orders.csv_archive)." /></div>;

  const errors = validateArchiveForm(form);
  const statuses = overview.data?.statuses ?? [];

  const review = async () => {
    setShowErrors(true);
    setCreated(null);
    if (errors.length) { toast.error(errors[0]); return; }
    if (previewM.isPending || createM.isPending) return; // no double submission
    try {
      const p = await previewM.mutateAsync(buildSelection(form));
      setPreview(p);
      setUnderstood(false);
      setConfirmOpen(true);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not review the selection"));
    }
  };

  const generate = async () => {
    if (!preview || !previewConfirmable(preview) || createM.isPending) return;
    try {
      const r = await createM.mutateAsync({ selection: preview.selection, expectedOrders: preview.orders });
      setCreated(r);
      setConfirmOpen(false);
      setPreview(null);
    } catch {
      setConfirmOpen(false); // the toast shows the server's reason; review again to continue
      setPreview(null);
    }
  };

  const download = async (code: string) => {
    if (!isValidArchiveCode(code) || downloading) return;
    setDownloading(code);
    const r = await csvArchiveService.download(code);
    setDownloading(null);
    if (!r.ok) toast.error(r.message);
  };

  const pickerColumns = [
    { title: "Order", dataIndex: "orderNumber", width: 150 },
    { title: "Created", dataIndex: "createdAt", width: 170, render: (v: string) => fmtDate(v) },
    { title: "Status", dataIndex: "status", width: 130, render: (v: string) => <Tag>{v}</Tag> },
    { title: "Payment", dataIndex: "paymentStatus", width: 110 },
    { title: "Total", dataIndex: "total", width: 100, align: "right" as const },
    { title: "", dataIndex: "offloaded", width: 150, render: (v: boolean) => (v ? <Tag color="orange">Offloaded (Phase 07)</Tag> : null) },
  ];

  const listColumns = [
    { title: "Archive", dataIndex: "code", render: (v: string, r: ArchiveSummary) => <div><div className="font-mono text-xs">{v}</div>{!r.readable && <Tag color="red">Unreadable manifest</Tag>}</div> },
    { title: "Created", dataIndex: "createdAt", width: 170, render: (v: string) => fmtDate(v) },
    { title: "Selection", dataIndex: "selection", render: (v: ArchiveSummary["selection"]) => <span className="text-xs">{selectionLabel(v)}</span> },
    { title: "Orders", width: 80, render: (_: any, r: ArchiveSummary) => r.totals?.orders ?? "-" },
    { title: "Size", dataIndex: "bytes", width: 90, render: (v: number) => formatBytes(v) },
    { title: "Notes", width: 170, render: (_: any, r: ArchiveSummary) => (<div className="flex flex-wrap gap-1">{r.warnings > 0 && <Tag color="orange">{r.warnings} warning(s)</Tag>}{r.exclusions > 0 && <Tag color="blue">{r.exclusions} exclusion(s)</Tag>}</div>) },
    { title: "Integrity", width: 210, render: (_: any, r: ArchiveSummary) => <VerificationStatusTag integrity={r.integrity} /> },
    { title: "", width: 230, fixed: "right" as const, render: (_: any, r: ArchiveSummary) => (
      <div className="flex gap-1">
        <VerifyRowButton canVerify={can} eligible={csvVerifyEligibility(r).eligible && r.readable !== false} reason={r.readable === false ? "The manifest of this archive is unreadable." : csvVerifyEligibility(r).reason} onClick={() => setVerifyCode(r.code)} />
        <Button size="small" icon={<MdDownload />} loading={downloading === r.code} disabled={!!downloading} onClick={() => download(r.code)}>Download</Button>
      </div>
    ) },
  ];

  return (
    <div className="space-y-4">
      <Alert type="info" showIcon title="Export only" description="A CSV archive is a copy of order data for safekeeping. Creating one never changes, deletes or offloads an order, and never touches stock, payments, invoices or customers. Use Verify on an archive to check its integrity; a new archive starts as not verified." />
      {overview.data && !overview.data.storage.writable && <Alert type="error" showIcon title="The archive storage location is not writable. Ask your administrator to check the server configuration." />}

      <Card title="Create a CSV archive">
        <div className="space-y-4">
          <Segmented value={form.mode} onChange={(v) => { setForm((f) => ({ ...f, mode: v as any })); setShowErrors(false); }} options={[{ label: "Date range", value: "FILTER" }, { label: "Selected orders", value: "SELECTED" }]} />

          {form.mode === "FILTER" ? (
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-sm">Created from<Input type="date" value={form.createdFrom} onChange={(e) => setForm((f) => ({ ...f, createdFrom: e.target.value }))} /></label>
              <label className="text-sm">Created to<Input type="date" value={form.createdTo} onChange={(e) => setForm((f) => ({ ...f, createdTo: e.target.value }))} /></label>
              <label className="text-sm">Status (optional)
                <Select allowClear className="w-full" placeholder="Any status" value={form.status || undefined} onChange={(v) => setForm((f) => ({ ...f, status: v ?? "" }))} options={statuses.map((s) => ({ value: s, label: s }))} />
              </label>
              <div className="text-xs text-gray-500 md:col-span-3">{overview.data?.dateBasis ?? "Dates are UTC calendar days on the order creation time; both ends are included."} Deleted orders and orders offloaded by Phase 07 are never included.</div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-4">
                <Input.Search allowClear placeholder="Order number" onSearch={(v) => setPick((p) => ({ ...p, search: v.trim(), page: 1 }))} />
                <Select allowClear placeholder="Any status" value={pick.status || undefined} onChange={(v) => setPick((p) => ({ ...p, status: v ?? "", page: 1 }))} options={statuses.map((s) => ({ value: s, label: s }))} />
                <Input type="date" aria-label="Created from" value={pick.from} onChange={(e) => setPick((p) => ({ ...p, from: e.target.value, page: 1 }))} />
                <Input type="date" aria-label="Created to" value={pick.to} onChange={(e) => setPick((p) => ({ ...p, to: e.target.value, page: 1 }))} />
              </div>
              <Table<PickerOrder>
                size="small" rowKey="id" loading={orders.isFetching} dataSource={orders.data?.items ?? []} columns={pickerColumns as any} scroll={{ x: 800 }}
                rowSelection={{ selectedRowKeys: form.selectedIds, preserveSelectedRowKeys: true, getCheckboxProps: (r) => ({ disabled: r.offloaded }), onChange: (keys) => setForm((f) => ({ ...f, selectedIds: keys.map(String).slice(0, MAX_SELECTED_ORDERS) })) }}
                pagination={{ current: pick.page, pageSize: 25, total: orders.data?.total ?? 0, showSizeChanger: false, onChange: (page) => setPick((p) => ({ ...p, page })) }}
              />
              <div className="text-sm">{form.selectedIds.length} of at most {MAX_SELECTED_ORDERS} order(s) selected. {form.selectedIds.length > 0 && <Button size="small" type="link" onClick={() => setForm((f) => ({ ...f, selectedIds: [] }))}>Clear selection</Button>}</div>
            </div>
          )}

          {showErrors && errors.length > 0 && <Alert type="error" showIcon title={errors.join(" ")} />}
          <Button type="primary" loading={previewM.isPending} disabled={createM.isPending} onClick={review}>Review and create archive…</Button>
        </div>
      </Card>

      {created && <CreatedPanel created={created} downloading={downloading === created.code} onDownload={() => download(created.code)} />}

      <Card title="Generated CSV archives" extra={<Button icon={<MdRefresh />} loading={list.isFetching} onClick={() => list.refetch()}>Refresh</Button>}>
        <Table<ArchiveSummary>
          size="small" rowKey="code" loading={list.isLoading} dataSource={list.data?.items ?? []} columns={listColumns as any} scroll={{ x: 1100 }}
          expandable={{ expandedRowRender: (r) => <ArchiveDetail code={r.code} /> }}
          pagination={{ current: listPage, pageSize: 10, total: list.data?.total ?? 0, showSizeChanger: false, onChange: setListPage }}
          locale={{ emptyText: "No CSV archives yet." }}
        />
      </Card>

      <Modal open={!!verifyCode} title={`Verify archive ${verifyCode ?? ""}`} footer={null} width={820} destroyOnHidden onCancel={() => setVerifyCode(null)}>
        {verifyCode && <VerificationPanel kind="CSV_ARCHIVE" id={verifyCode} canVerify={can} eligible={csvVerifyEligibility({ code: verifyCode }).eligible} integrity={list.data?.items.find((a) => a.code === verifyCode)?.integrity} />}
      </Modal>

      <Modal
        open={confirmOpen} title="Create this CSV archive?" okText="Generate archive" cancelText="Back" mask={{ closable: false }} closable={!createM.isPending} destroyOnHidden
        okButtonProps={{ disabled: !previewConfirmable(preview) || !understood, loading: createM.isPending }} cancelButtonProps={{ disabled: createM.isPending }}
        onCancel={() => { if (!createM.isPending) setConfirmOpen(false); }} onOk={generate}
      >
        {preview && (
          <div className="space-y-3 text-sm">
            <div>{describeSelection(preview.selection).map((l) => <div key={l} className="font-medium">{l}</div>)}</div>
            <div><b>{preview.orders}</b> order(s) will be archived. Estimated rows: {Object.entries(preview.expectedRecords).filter(([k]) => ENTITY_LABEL[k]).map(([k, v]) => `${ENTITY_LABEL[k]} ${v}`).join(" · ")}.</div>
            {preview.exclusions.map((x) => <Alert key={x.code} type="warning" showIcon title={`${x.message}${x.count ? ` (${x.count})` : ""}`} />)}
            {preview.blockers.map((x) => <Alert key={x.code} type="error" showIcon title={x.message} description={x.count ? `${x.count} order(s) affected` : undefined} />)}
            <ul className="m-0 list-disc pl-5 text-gray-600">
              <li>Nothing is deleted or changed: orders, items, payments, invoices and stock stay exactly as they are.</li>
              <li>Customer details (name, phone, e-mail, address) are in the files. Keep the archive private.</li>
              <li>Files: {(overview.data?.files ?? []).map((f) => f.name.replace("csv/", "")).join(", ") || "orders, items, payments, invoices and related records"}, plus a manifest.</li>
              <li>The archive is generated but not integrity-verified.</li>
            </ul>
            {createM.isPending && <Alert type="info" showIcon title="Generating the archive… keep this page open. This can take a while for large ranges." />}
            <Checkbox checked={understood} disabled={createM.isPending || !previewConfirmable(preview)} onChange={(e) => setUnderstood(e.target.checked)}>I understand this creates a copy and changes nothing.</Checkbox>
          </div>
        )}
      </Modal>
    </div>
  );
}

function CreatedPanel({ created, downloading, onDownload }: { created: { code: string; bytes: number; manifest: any }; downloading: boolean; onDownload: () => void }) {
  const t = created.manifest?.totals ?? {};
  const warnings: any[] = created.manifest?.warnings ?? [];
  return (
    <Alert
      type={warnings.length ? "warning" : "success"} showIcon
      title={`Archive ${created.code} created (${formatBytes(created.bytes)})`}
      description={
        <div className="space-y-1 text-sm">
          <div>{t.orders ?? 0} orders · {t.order_items ?? 0} items · {t.payments ?? 0} payments · {t.invoices ?? 0} invoices · {t.order_events ?? 0} events</div>
          {warnings.map((w) => <div key={w.code}>⚠ {w.message}{w.count ? ` (${w.count})` : ""}</div>)}
          <div className="text-gray-600">Not verified yet.</div>
          <Button size="small" type="primary" icon={<MdDownload />} loading={downloading} onClick={onDownload}>Download ZIP</Button>
        </div>
      }
    />
  );
}

function ArchiveDetail({ code }: { code: string }) {
  const q = useArchiveDetail(code);
  if (q.isLoading) return <div className="text-sm text-gray-500">Loading…</div>;
  if (q.isError || !q.data) return <Alert type="error" showIcon title="This archive's manifest could not be read." />;
  const m = q.data;
  return (
    <div className="space-y-2 text-xs">
      <div>Created {fmtDate(m.createdAt)} · format v{m.formatVersion} · source {m.source?.environment ?? "?"}/{m.source?.database ?? "?"} · orders from {fmtDate(m.exportedOrderDateRange?.from)} to {fmtDate(m.exportedOrderDateRange?.to)}</div>
      <Table size="small" pagination={false} rowKey="name" dataSource={m.files ?? []}
        columns={[{ title: "File", dataIndex: "name" }, { title: "Records", dataIndex: "records", align: "right" as const }, { title: "Size", dataIndex: "bytes", align: "right" as const, render: (v: number) => formatBytes(v) }]} />
      {(m.warnings ?? []).map((w: any) => <div key={w.code} className="text-orange-600">Warning: {w.message}{w.count ? ` (${w.count})` : ""}</div>)}
      {(m.exclusions ?? []).map((x: any, i: number) => <div key={`${x.code}${i}`} className="text-gray-600">Not included: {x.message}{x.count ? ` (${x.count})` : ""}</div>)}
      <div className="text-gray-500">{m.integrity?.note}</div>
    </div>
  );
}
