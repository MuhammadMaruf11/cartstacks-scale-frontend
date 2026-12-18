"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Input, Modal, Select, Space, Table, Tabs, Tag, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { buildVisitorDataExport, type VisitorExportDataset } from "@/lib/visitorDataExport";
import { saveCsvFile, saveJsonFile } from "@/lib/csvDownload";
import { visitorDataCsv } from "@/lib/visitorDataCsv";
import { useAdminSession } from "@/hooks/useAdminSession";

const datasets: { key: VisitorExportDataset; label: string }[] = [
  { key: "visitors", label: "Visitors" }, { key: "sessions", label: "Sessions" },
  { key: "page_views", label: "Page views" }, { key: "events", label: "Events" },
  { key: "campaign_attribution", label: "Campaign attribution" }, { key: "product_interactions", label: "Product interactions" },
];
type Row = Record<string, unknown> & { id: string };
const unwrap = (value: any) => value?.data?.data ?? value?.data ?? value;
const pretty = (value: unknown) => value == null ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);

export default function VisitorDataManagement({ dateParams }: { dateParams: Record<string, string> | null }) {
  const { user } = useAdminSession();
  const [dataset, setDataset] = useState<VisitorExportDataset>("visitors");
  const [q, setQ] = useState("");
  const [campaign, setCampaign] = useState("");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [selectedVisitorIds, setSelectedVisitorIds] = useState<string[]>([]);
  const [bulkPreview, setBulkPreview] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, contextHolder] = message.useMessage();
  const params = useMemo(() => ({ ...(dateParams ?? {}), dataset, page: String(page), pageSize: "25", sort, ...(q.trim() && { q: q.trim() }), ...(campaign.trim() && { campaign: campaign.trim() }), ...(source.trim() && { source: source.trim() }), ...(medium.trim() && { medium: medium.trim() }) }), [dateParams, dataset, page, sort, q, campaign, source, medium]);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!dateParams || user?.role !== "SUPER_ADMIN") return;
    setLoading(true); setError(null);
    try {
      const response = await clientApi.get(endpoints.analytics.visitorsManage, { params, signal });
      const body = unwrap(response);
      if (body?.success !== true || !Array.isArray(body.data) || !Number.isInteger(body.meta?.total)) throw new Error("Unexpected visitor management response.");
      setRows(body.data); setTotal(body.meta.total);
    } catch (e: any) {
      if (e?.name !== "CanceledError" && e?.name !== "AbortError") setError(e?.response?.data?.message ?? e?.message ?? "Visitor data could not be loaded.");
    } finally { setLoading(false); }
  }, [dateParams, params, user?.role]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  useEffect(() => { setSelectedVisitorIds([]); setBulkPreview(null); }, [dataset, dateParams, q, campaign, source, medium]);

  const inspect = async (row: Row) => {
    setSelected(row); setDetail(null); setDetailLoading(true);
    const relatedVisitorId = dataset === "visitors" ? row.id : (row.visitorId ?? (row.session as { visitorId?: string } | undefined)?.visitorId);
    if (typeof relatedVisitorId !== "string") { setDetail({ record: row }); setDetailLoading(false); return; }
    try {
      const response = await clientApi.get(endpoints.analytics.visitorManageDetail(relatedVisitorId), { params: { ...(dateParams ?? {}), dataset: "visitors", page: "1", pageSize: "50" } });
      setDetail(unwrap(response));
    } catch (e: any) { setDetail({ error: e?.response?.data?.message ?? "Visitor details could not be loaded." }); }
    finally { setDetailLoading(false); }
  };

  const removeVisitor = async () => {
    if (!detail?.counts || !detail?.deleteConfirmation || !selected) return;
    setBusy(true);
    try {
      const response = await clientApi.delete(endpoints.analytics.visitorManageDelete(selected.id), { data: {
        confirm: true, confirmation: detail.deleteConfirmation, expectedVisitors: detail.counts.visitors,
        expectedSessions: detail.counts.sessions, expectedPageViews: detail.counts.pageViews, expectedEvents: detail.counts.events,
      } });
      const result = unwrap(response);
      msg.success(`Deleted ${result.deleted?.sessions ?? 0} sessions and related visitor data.`);
      setSelected(null); setDetail(null); void load();
    } catch (e: any) { msg.error(e?.response?.data?.message ?? "Visitor deletion failed. Refresh details and try again."); }
    finally { setBusy(false); }
  };

  const previewBulkDelete = async () => {
    if (dataset !== "visitors" || selectedVisitorIds.length === 0) return;
    setBusy(true);
    try {
      const response = await clientApi.post(endpoints.analytics.visitorsBulkDeletePreview, { visitorIds: selectedVisitorIds });
      const body = unwrap(response);
      if (body?.success !== true || body.selectedVisitors !== selectedVisitorIds.length || !body.confirmationToken || !body.counts) throw new Error("The bulk deletion preview was incomplete.");
      setBulkPreview(body);
    } catch (e: any) { msg.error(e?.response?.data?.message ?? e?.message ?? "Could not preview the selected visitor records."); }
    finally { setBusy(false); }
  };

  const deleteSelectedVisitors = async () => {
    if (!bulkPreview || selectedVisitorIds.length !== bulkPreview.selectedVisitors) return;
    setBusy(true);
    try {
      const response = await clientApi.post(endpoints.analytics.visitorsBulkDelete, {
        visitorIds: selectedVisitorIds, confirm: true, confirmation: bulkPreview.confirmationToken,
        expectedVisitors: bulkPreview.counts.visitors, expectedSessions: bulkPreview.counts.sessions,
        expectedPageViews: bulkPreview.counts.pageViews, expectedEvents: bulkPreview.counts.events,
      });
      const result = unwrap(response);
      msg.success(`Deleted ${result.deleted.visitors} visitors, ${result.deleted.sessions} sessions, ${result.deleted.pageViews} page views, and ${result.deleted.events} events.`);
      setSelectedVisitorIds([]); setBulkPreview(null); void load();
    } catch (e: any) { msg.error(e?.response?.data?.message ?? "Bulk deletion failed. Preview the current selection again."); setBulkPreview(null); }
    finally { setBusy(false); }
  };

  const exportDataset = async (format: "json" | "csv") => {
    if (!dateParams || busy) return;
    setBusy(true);
    try {
      const file = await buildVisitorDataExport({ ...dateParams, ...(q.trim() && { q: q.trim() }), ...(campaign.trim() && { campaign: campaign.trim() }), ...(source.trim() && { source: source.trim() }), ...(medium.trim() && { medium: medium.trim() }) }, {
        dataExportPage: async (query, signal) => unwrap(await clientApi.get(endpoints.analytics.visitorsDataExport, { params: query, signal })),
      }, undefined, [dataset]);
      const records = file.datasets[dataset] as unknown[];
      if (records.length !== file.counts[dataset]) throw new Error("Export is incomplete; no file was saved.");
      await clientApi.post(endpoints.analytics.visitorsDataExportAudit, { dataset, format, recordCount: records.length, fromDate: file.range.fromDate, toDate: file.range.toDate });
      const filename = `cartstacks-scale-${dataset}-${file.range.fromDate}-${file.range.toDate}`;
      if (format === "json") saveJsonFile(`${filename}.json`, file); else saveCsvFile(`${filename}.csv`, visitorDataCsv(dataset, records, file.range, records.length));
      msg.success(`Exported ${records.length} ${dataset} records.`);
    } catch (e: any) { msg.error(e?.response?.data?.message ?? e?.message ?? "Export failed; no complete file was saved."); }
    finally { setBusy(false); }
  };

  if (user?.role !== "SUPER_ADMIN") return null;
  const visibleKeys = Object.keys(rows[0] ?? {}).filter((key) => key !== "id");
  if (dataset === "campaign_attribution" && visibleKeys.includes("attributedOrderCount")) {
    visibleKeys.splice(visibleKeys.indexOf("attributedOrderCount"), 1);
    visibleKeys.unshift("attributedOrderCount");
  }
  const columns: ColumnsType<Row> = [
    ...visibleKeys.slice(0, 5).map((key) => ({ title: key, dataIndex: key, key, render: (value: unknown) => <span className="max-w-xs truncate" title={pretty(value)}>{pretty(value)}</span> })),
    { title: "Inspect", key: "inspect", render: (_value, row) => <Button size="small" onClick={() => void inspect(row)}>{dataset === "visitors" ? "Visitor detail" : (row.visitorId || (row.session as { visitorId?: string } | undefined)?.visitorId) ? "Open related visitor" : "Inspect"}</Button> },
  ];
  return <Card title="Visitor data management" extra={<Space><Button disabled={busy || !dateParams} onClick={() => void exportDataset("csv")}>Export CSV</Button><Button disabled={busy || !dateParams} onClick={() => void exportDataset("json")}>Export JSON</Button></Space>}>
    {contextHolder}
    <p className="mb-3 text-sm text-text-muted">Pseudonymous first-party analytics records only. Historical tracking facts are read-only; deletion and exports are audited.</p>
    <Tabs activeKey={dataset} onChange={(key) => { setDataset(key as VisitorExportDataset); setPage(1); }} items={datasets.map((item) => ({ key: item.key, label: item.label }))} />
    <Space wrap className="mb-3">
      <Input aria-label="Search visitor data" placeholder="Search records" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} maxLength={120} />
      <Input aria-label="Filter campaign" placeholder="Campaign" value={campaign} onChange={(e) => { setCampaign(e.target.value); setPage(1); }} maxLength={100} />
      <Input aria-label="Filter source" placeholder="Source" value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} maxLength={100} />
      <Input aria-label="Filter medium" placeholder="Medium" value={medium} onChange={(e) => { setMedium(e.target.value); setPage(1); }} maxLength={100} />
      <Select aria-label="Sort records" value={sort} onChange={(value) => { setSort(value); setPage(1); }} options={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }]} />
      {dataset === "visitors" && <Button disabled={!selectedVisitorIds.length || busy} onClick={() => void previewBulkDelete()}>Preview selected deletion ({selectedVisitorIds.length})</Button>}
    </Space>
    {bulkPreview && <Alert className="mb-3" type="warning" showIcon title={`Selected visitors: ${bulkPreview.counts.visitors}; sessions: ${bulkPreview.counts.sessions}; page views: ${bulkPreview.counts.pageViews}; events: ${bulkPreview.counts.events}.`} description={<Space><span>Deleting visitors cascades to all listed related records. This exact preview must still match at confirmation.</span><Button danger loading={busy} onClick={() => Modal.confirm({ title: "Permanently delete these selected visitors?", content: `This removes ${bulkPreview.counts.visitors} visitors, ${bulkPreview.counts.sessions} sessions, ${bulkPreview.counts.pageViews} page views, and ${bulkPreview.counts.events} events. The operation is audited and retry-safe.`, okText: "Delete selected data", okButtonProps: { danger: true }, onOk: deleteSelectedVisitors })}>Confirm deletion</Button><Button disabled={busy} onClick={() => setBulkPreview(null)}>Cancel</Button></Space>} />}
    {error && <Alert className="mb-3" type="error" showIcon title={error} action={<Button size="small" onClick={() => void load()}>Retry</Button>} />}
    <Table<Row> rowKey="id" size="small" columns={columns} dataSource={rows} loading={loading} rowSelection={dataset === "visitors" ? { selectedRowKeys: selectedVisitorIds, getCheckboxProps: (row) => ({ disabled: selectedVisitorIds.length >= 50 && !selectedVisitorIds.includes(row.id) }), onChange: (keys) => { setSelectedVisitorIds(keys.map(String)); setBulkPreview(null); } } : undefined} locale={{ emptyText: "No visitor data for these filters." }} pagination={{ current: page, pageSize: 25, total, showTotal: (n) => `${n} records`, onChange: setPage }} scroll={{ x: true }} />
    <Modal title="Visitor details" open={!!selected} onCancel={() => { setSelected(null); setDetail(null); }} footer={detail?.deleteConfirmation ? <Space><Button danger loading={busy} onClick={() => Modal.confirm({ title: "Delete this visitor and all related analytics?", content: `This permanently removes ${detail.counts.sessions} sessions, ${detail.counts.pageViews} page views, and ${detail.counts.events} events.`, okText: "Delete visitor data", okButtonProps: { danger: true }, onOk: removeVisitor })}>Delete visitor data</Button><Button onClick={() => setSelected(null)}>Close</Button></Space> : <Button onClick={() => setSelected(null)}>Close</Button>} width={900}>
      {detailLoading && <Tag>Loading visitor detail…</Tag>}{detail?.error && <Alert type="error" title={detail.error} />}
      {detail?.visitor && <div className="space-y-3"><pre className="overflow-auto rounded bg-gray-50 p-3 text-xs">{JSON.stringify({ visitor: detail.visitor, counts: detail.counts, sessions: detail.sessions, pageViews: detail.pageViews, events: detail.events, meta: detail.meta }, null, 2)}</pre><p className="text-xs text-text-muted">Related records are capped by the API. Export the selected date range for the complete matching dataset.</p></div>}
      {detail?.record && <pre className="overflow-auto rounded bg-gray-50 p-3 text-xs">{JSON.stringify(detail.record, null, 2)}</pre>}
    </Modal>
  </Card>;
}
