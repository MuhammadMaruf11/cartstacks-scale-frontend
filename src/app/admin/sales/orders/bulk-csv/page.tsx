/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Upload, Button, Table, Tag, Alert, Popconfirm, Progress, Input, Segmented, Collapse } from "antd";
import toast from "react-hot-toast";
import { MdUpload, MdDownload } from "react-icons/md";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useBulkBatch, useBulkDiscard, useBulkGuide, useBulkHistory, useBulkPreview, useBulkRevalidate, useBulkRun,
} from "@/hooks/useOrderBulkCsv";
import { orderBulkCsvService } from "@/services/orderBulkCsvService";
import {
  BULK_BATCH_COLOR, BULK_BATCH_LABEL, BULK_MAX_BYTES, BULK_MAX_ORDERS, BULK_OP_COLOR, BULK_ORDER_COLOR, BULK_ORDER_LABEL,
  COLUMN_REFERENCE, BulkBatch, BulkFilter, BulkOrder, bulkActions, buildEdits, cellOf, draftKey, filterOrders, flattenErrors,
  orderRef, progressPercent,
} from "@/lib/orderBulkCsv";

const E = endpoints.orders.bulkCsv;
const money = (v: any) => (v === undefined || v === null || v === "" ? "-" : String(v));

export default function BulkOrderCsvPage() {
  const { hasPermission } = usePermissions();
  const canImport = hasPermission("orders.import");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [filter, setFilter] = useState<BulkFilter>("ALL");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<number[]>([]);
  const [running, setRunning] = useState<BulkBatch | null>(null);

  const history = useBulkHistory(historyPage, canImport);
  const guide = useBulkGuide(canImport);
  const batchQ = useBulkBatch(activeId);
  const preview = useBulkPreview();
  const revalidate = useBulkRevalidate(activeId);
  const discard = useBulkDiscard();
  const run = useBulkRun((b) => setRunning(b));

  const batch: BulkBatch | undefined = running?.id === activeId && run.isPending ? { ...(batchQ.data as BulkBatch), ...running } : batchQ.data;
  const orders: BulkOrder[] = batch?.orders ?? [];
  const actions = batch ? bulkActions(batch) : null;
  const errors = flattenErrors(orders, ["INVALID", "FAILED", "PARTIAL"]);
  const previewed = batch?.status === "PREVIEWED";
  const editCount = buildEdits(drafts, orders).length + removed.length;

  const download = async (path: string, fallback: string) => {
    try {
      await orderBulkCsvService.download(path, fallback);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Download failed"));
    }
  };

  const open = (id: string | null) => {
    setActiveId(id);
    setDrafts({});
    setRemoved([]);
    setFilter("ALL");
    setRunning(null);
  };

  const onFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Only .csv files are supported (save the sheet as CSV UTF-8)");
      return false;
    }
    if (file.size > BULK_MAX_BYTES) {
      toast.error("The file is larger than 5 MB");
      return false;
    }
    const b = await preview.mutateAsync(file).catch(() => null);
    if (b) open(b.id);
    return false;
  };

  const applyCorrections = async () => {
    if (!batch) return;
    const edits = buildEdits(drafts, orders);
    const b = await revalidate.mutateAsync({ revision: batch.revision, edits, removeRows: removed }).catch(() => null);
    if (b) {
      setDrafts({});
      setRemoved([]);
      toast.success(b.invalidOrders ? `${b.invalidOrders} order(s) still have problems` : "All orders are valid");
    }
  };

  const execute = async (kind: "confirm" | "retry") => {
    if (!batch) return;
    setRunning(batch);
    const b = await run.mutateAsync({ id: batch.id, kind }).catch(() => null);
    setRunning(null);
    if (b) toast.success(`Finished: ${b.createdOrders} created, ${b.updatedOrders} updated, ${b.deletedOrders} deleted, ${b.failedOrders + b.partialOrders} need attention`);
  };

  if (!canImport) {
    return <div className="p-6"><Alert type="warning" showIcon title="You do not have permission to bulk-manage orders (orders.import)." /></div>;
  }

  const customerOf = (o: BulkOrder) => o.rows[0]?.cells?.customer_name || "";

  const rowsTable = (o: BulkOrder) => (
    <div>
      {o.warnings?.length > 0 && o.warnings.map((w, i) => <Alert key={i} type="info" showIcon className="!mb-2" title={w} />)}
      {o.changes?.length > 0 && (
        <div className="mb-2 text-sm">
          <b>Will change:</b>{" "}
          {o.changes.map((c) => (
            <Tag key={c.field}>{c.field}{c.masked ? "" : `: ${c.before ?? "-"} → ${c.after ?? "-"}`}</Tag>
          ))}
        </div>
      )}
      <Table
        size="small" pagination={false} rowKey="rowNumber" dataSource={o.rows}
        columns={[
          { title: "Row", dataIndex: "rowNumber", width: 60 },
          { title: "SKU", render: (_: any, r: any) => r.cells.sku || "-" },
          { title: "Variation", render: (_: any, r: any) => r.cells.variation || "-" },
          { title: "Qty", render: (_: any, r: any) => r.cells.quantity || "-", width: 70 },
          { title: "Unit price", render: (_: any, r: any) => money(r.cells.unit_price), width: 100 },
          {
            title: "Problems",
            render: (_: any, r: any) => {
              const errs = (o.errors ?? []).filter((e) => e.row === r.rowNumber);
              return errs.length ? errs.map((e, i) => <div key={i} className="text-red-600 text-xs"><b>{e.field}</b>: {e.message}</div>) : "-";
            },
          },
        ]}
      />
    </div>
  );

  const orderColumns: any[] = [
    { title: "#", dataIndex: "groupIndex", width: 50, render: (v: number) => v + 1 },
    { title: "Operation", dataIndex: "operation", width: 100, render: (v: string) => v ? <Tag color={BULK_OP_COLOR[v]}>{v}</Tag> : "-" },
    { title: "Order", render: (_: any, o: BulkOrder) => (o.orderId ? <Link href={`/admin/sales/orders/${o.orderId}`}>{o.orderNumber ?? orderRef(o)}</Link> : orderRef(o)) },
    { title: "Customer", render: (_: any, o: BulkOrder) => customerOf(o) || "-" },
    { title: "Items", width: 70, render: (_: any, o: BulkOrder) => o.summary?.itemCount ?? o.rows.length },
    { title: "Total", width: 100, render: (_: any, o: BulkOrder) => money(o.summary?.total) },
    { title: "Rows", width: 90, render: (_: any, o: BulkOrder) => (o.rows.length ? `${o.rows[0].rowNumber}${o.rows.length > 1 ? `-${o.rows[o.rows.length - 1].rowNumber}` : ""}` : "-") },
    { title: "Status", dataIndex: "status", width: 120, render: (v: string) => <Tag color={BULK_ORDER_COLOR[v]}>{BULK_ORDER_LABEL[v] ?? v}</Tag> },
    { title: "Issues", width: 70, render: (_: any, o: BulkOrder) => (o.errors?.length ? <Tag color="red">{o.errors.length}</Tag> : "-") },
  ];

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Bulk CSV Orders</h1>
          <p className="text-sm text-gray-500">Add, update or delete up to {BULK_MAX_ORDERS} orders from one spreadsheet file. Nothing is changed until you have reviewed the result and pressed Execute.</p>
        </div>
        <Link href="/admin/sales/orders"><Button>Back to All Orders</Button></Link>
      </div>

      <div className="rounded border p-4 space-y-3">
        <ol className="m-0 grid gap-3 pl-0 text-sm sm:grid-cols-4" style={{ listStyle: "none" }}>
          <li><b>1. Download</b><div className="text-gray-500">The template (empty) or the sample (3 example orders made from your own products).</div></li>
          <li><b>2. Fill in</b><div className="text-gray-500">One row per product item. Save as CSV UTF-8.</div></li>
          <li><b>3. Upload and review</b><div className="text-gray-500">Every row is checked; problems are listed by row and column.</div></li>
          <li><b>4. Execute</b><div className="text-gray-500">Only valid orders are processed. Invalid ones are never imported.</div></li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button icon={<MdDownload />} onClick={() => download(E.template, "cartstacks-scale-bulk-orders-template.csv")}>Download template</Button>
          <Button icon={<MdDownload />} onClick={() => download(E.sample, "cartstacks-scale-bulk-orders-sample.csv")}>Download sample (your products)</Button>
        </div>
        <p className="m-0 text-xs text-gray-500">
          The sample only <b>creates</b> new third-party orders (Pending, Unpaid) using SKUs from your catalogue, so importing it is safe and passes the same checks as any file.
          Uploading the same file twice is caught as duplicates.
        </p>
      </div>

      <Collapse
        items={[{
          key: "ref", label: "What goes in each column, and what CREATE / UPDATE / DELETE do",
          children: (
            <div className="space-y-3">
              {guide.isLoading && <span className="text-sm text-gray-500">Loading…</span>}
              {guide.isError && <Alert type="warning" showIcon title="The live column guide could not be loaded; showing the short reference." />}
              {guide.data ? (
                <>
                  <Table size="small" pagination={false} rowKey="column" scroll={{ x: 640 }} dataSource={guide.data.columns}
                    columns={[
                      { title: "Column", dataIndex: "column", render: (v: string) => <code>{v}</code> },
                      { title: "Needed", dataIndex: "required", width: 150, render: (v: string) => ({ always: <Tag color="red">always</Tag>, create: <Tag color="orange">to CREATE</Tag>, "update-delete-identity": <Tag color="blue">UPDATE / DELETE</Tag>, optional: <Tag>optional</Tag> } as any)[v] ?? v },
                      { title: "What to enter", dataIndex: "summary" },
                      { title: "Example", dataIndex: "example", width: 150, render: (v: string) => <code>{v}</code> },
                    ] as any} />
                  <ul className="list-disc pl-5 text-sm text-gray-600">
                    {guide.data.operations.map((o) => <li key={o.operation}><b>{o.operation}</b>: {o.description}</li>)}
                    <li>Rows of the same order carry the same platform and order id; blank repeats are fine.</li>
                    <li>An order appears once per file. Maximum {guide.data.limits.maxFileMb} MB and {guide.data.limits.maxOrders} orders.</li>
                  </ul>
                </>
              ) : (
                <Table size="small" pagination={false} rowKey="name" dataSource={COLUMN_REFERENCE}
                  columns={[{ title: "Column", dataIndex: "name" }, { title: "Needed", dataIndex: "required" }, { title: "Notes", dataIndex: "note" }]} />
              )}
            </div>
          ),
        }]}
      />

      <div className="rounded border p-4">
        <Upload accept=".csv,text/csv" showUploadList={false} beforeUpload={onFile} disabled={preview.isPending}>
          <Button type="primary" icon={<MdUpload />} loading={preview.isPending}>Upload CSV and review</Button>
        </Upload>
      </div>

      {batch && (
        <div className="rounded border p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <b>{batch.fileName}</b>
              <Tag color={BULK_BATCH_COLOR[batch.status]}>{BULK_BATCH_LABEL[batch.status] ?? batch.status}</Tag>
            </div>
            <div className="flex flex-wrap gap-2">
              {actions?.canCorrect && (
                <Button loading={revalidate.isPending} onClick={() => revalidate.mutate({ revision: batch.revision })}>Revalidate</Button>
              )}
              {actions?.canConfirm && (
                <Popconfirm
                  title={`Execute ${batch.validOrders} valid order(s)?`}
                  description={batch.invalidOrders > 0 ? `${batch.invalidOrders} invalid order(s) will NOT be processed.` : "Each order runs in its own transaction."}
                  okText="Execute" onConfirm={() => execute("confirm")}
                >
                  <Button type="primary" loading={run.isPending}>Execute valid orders</Button>
                </Popconfirm>
              )}
              {actions?.canContinue && <Button type="primary" loading={run.isPending} onClick={() => execute("confirm")}>Continue</Button>}
              {actions?.canRetry && <Button loading={run.isPending} onClick={() => execute("retry")}>Retry failed</Button>}
              {actions?.hasErrorReport && (
                <>
                  <Button icon={<MdDownload />} onClick={() => download(E.errorReport(batch.id), "error-report.csv")}>Error report</Button>
                  <Button icon={<MdDownload />} onClick={() => download(E.failedRows(batch.id), "failed-rows.csv")}>Failed rows (fix &amp; re-upload)</Button>
                </>
              )}
              {actions?.canDiscard && (
                <Popconfirm title="Discard this preview?" okText="Discard" onConfirm={async () => { await discard.mutateAsync(batch.id); open(null); }}>
                  <Button danger>Discard</Button>
                </Popconfirm>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-sm">
            <Tag>{batch.totalRows} rows</Tag><Tag>{batch.totalOrders} orders</Tag>
            <Tag color="green">CREATE {batch.createOps}</Tag><Tag color="blue">UPDATE {batch.updateOps}</Tag><Tag color="red">DELETE {batch.deleteOps}</Tag>
            <Tag color="green">Valid {batch.validOrders}</Tag><Tag color="red">Invalid {batch.invalidOrders}</Tag><Tag>No change {batch.unchangedOrders}</Tag>
            {batch.status !== "PREVIEWED" && (
              <>
                <Tag color="green">Created {batch.createdOrders}</Tag><Tag color="green">Updated {batch.updatedOrders}</Tag><Tag color="green">Deleted {batch.deletedOrders}</Tag>
                <Tag color="orange">Partly done {batch.partialOrders}</Tag><Tag color="red">Failed {batch.failedOrders}</Tag>
              </>
            )}
          </div>

          {(batch.warnings ?? []).map((w, i) => <Alert key={i} type="warning" showIcon title={w} />)}
          {previewed && batch.invalidOrders > 0 && (
            <Alert type="error" showIcon title={`${batch.invalidOrders} invalid order(s) will NOT be imported. Correct them below and revalidate, or leave them out.`} />
          )}
          {batch.status === "PROCESSING" && <Progress percent={progressPercent(batch)} status="active" />}
          {batch.status === "PROCESSING" && !run.isPending && (
            <Alert type="info" showIcon title="This batch is not finished. Press Continue to process the remaining orders." />
          )}
          {batch.status === "COMPLETED_WITH_ERRORS" && batch.partialOrders > 0 && (
            <Alert type="warning" showIcon title="Partly done orders were created or changed, but a later step (status / payment) failed. They are NOT retried automatically: see the reason and fix them on the order." />
          )}

          {errors.length > 0 && (
            <div>
              <h3 className="font-semibold mb-2">Problems ({errors.length})</h3>
              <Table
                size="small" rowKey="key" dataSource={errors} pagination={{ pageSize: 20, hideOnSinglePage: true }}
                columns={[
                  { title: "Row", dataIndex: "row", width: 60 },
                  { title: "Field", dataIndex: "field", width: 150 },
                  { title: "Reason", dataIndex: "message" },
                  { title: "Order", dataIndex: "orderRef", width: 190 },
                  ...(previewed && actions?.canCorrect ? [
                    {
                      title: "Correct value", width: 230,
                      render: (_: any, e: any) => {
                        if (removed.includes(e.row)) return <Tag>row removed</Tag>;
                        const k = draftKey(e.row, e.field);
                        return (
                          <Input size="small" value={drafts[k] ?? cellOf(orders, e.row, e.field)}
                            onChange={(ev) => setDrafts((d) => ({ ...d, [k]: ev.target.value }))} />
                        );
                      },
                    },
                    {
                      title: "", width: 90,
                      render: (_: any, e: any) => (
                        <Button size="small" type="link" danger onClick={() => setRemoved((r) => (r.includes(e.row) ? r.filter((x) => x !== e.row) : [...r, e.row]))}>
                          {removed.includes(e.row) ? "Undo" : "Remove row"}
                        </Button>
                      ),
                    },
                  ] : []),
                ] as any}
              />
              {previewed && actions?.canCorrect && (
                <Button type="primary" className="mt-2" disabled={editCount === 0} loading={revalidate.isPending} onClick={applyCorrections}>
                  Apply {editCount} correction(s) and revalidate
                </Button>
              )}
            </div>
          )}

          <div>
            <Segmented
              value={filter} onChange={(v) => setFilter(v as BulkFilter)}
              options={previewed
                ? [{ label: "All", value: "ALL" }, { label: "Valid", value: "VALID" }, { label: "Invalid", value: "INVALID" }, { label: "No change", value: "NO_CHANGE" }]
                : [{ label: "All", value: "ALL" }, { label: "Done", value: "DONE" }, { label: "Need attention", value: "PROBLEM" }, { label: "No change", value: "NO_CHANGE" }]}
            />
            <Table
              className="mt-2" size="small" rowKey="id" columns={orderColumns} dataSource={filterOrders(orders, filter)}
              pagination={{ pageSize: 25, hideOnSinglePage: true }}
              expandable={{ expandedRowRender: rowsTable, rowExpandable: (o) => o.rows.length > 0 || (o.warnings?.length ?? 0) > 0 }}
              loading={batchQ.isFetching && !batch}
            />
          </div>
        </div>
      )}

      <div className="rounded border p-4">
        <h3 className="font-semibold mb-2">Previous batches</h3>
        <Table
          size="small" rowKey="id" loading={history.isLoading} dataSource={history.data?.items ?? []}
          locale={{ emptyText: "No files uploaded yet. Download the sample above and upload it to see how it works." }}
          pagination={{ current: historyPage, pageSize: 10, total: history.data?.total ?? 0, onChange: setHistoryPage, hideOnSinglePage: true }}
          columns={[
            { title: "File", dataIndex: "fileName" },
            { title: "Status", dataIndex: "status", render: (v: string) => <Tag color={BULK_BATCH_COLOR[v]}>{BULK_BATCH_LABEL[v] ?? v}</Tag> },
            { title: "Orders", dataIndex: "totalOrders" },
            { title: "Created / Updated / Deleted", render: (_: any, b: BulkBatch) => `${b.createdOrders} / ${b.updatedOrders} / ${b.deletedOrders}` },
            { title: "Failed", render: (_: any, b: BulkBatch) => b.failedOrders + b.partialOrders + b.invalidOrders },
            { title: "Date", dataIndex: "createdAt", render: (v: string) => new Date(v).toLocaleString() },
            { title: "", render: (_: any, b: BulkBatch) => <Button size="small" onClick={() => open(b.id)}>Open</Button> },
          ] as any}
        />
      </div>
    </div>
  );
}
