/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { Alert, Button, InputNumber, Popconfirm, Switch, Table, Tag } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { orderOffloadingService, type OffloadSettings } from "@/services/orderOffloadingService";
import ResultModal from "./ResultModal";

const dt = (v?: string | null) => (v ? new Date(v).toLocaleString() : "—");

// Automatic offloading settings. Off by default. When on, the server checks every 6 hours, picks eligible finished orders older
// than the configured age (never pending/processing/active ones), builds one verified package per pass, then removes the items.
export default function AutoTab() {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ["offload-settings"], queryFn: orderOffloadingService.settings, retry: false });
  const preview = useQuery({ queryKey: ["offload-auto-preview", settings.data], queryFn: orderOffloadingService.autoPreview, retry: false, enabled: !!settings.data });
  const runs = useQuery({ queryKey: ["offload-runs"], queryFn: orderOffloadingService.runs, retry: false });
  const overview = useQuery({ queryKey: ["offload-overview"], queryFn: orderOffloadingService.overview, retry: false });
  const [form, setForm] = useState<OffloadSettings>({ enabled: false, minAgeDays: 180, batchSize: 100 });
  const [result, setResult] = useState<any | null>(null);
  useEffect(() => { if (settings.data) setForm(settings.data); }, [settings.data]);
  const dirty = !!settings.data && JSON.stringify(form) !== JSON.stringify(settings.data);

  const save = useMutation({
    mutationFn: () => orderOffloadingService.saveSettings(form),
    onSuccess: () => { toast.success("Settings saved"); qc.invalidateQueries({ queryKey: ["offload-settings"] }); qc.invalidateQueries({ queryKey: ["offload-overview"] }); },
    onError: (e: unknown) => toast.error(apiErrorMessage(e, "Could not save the settings")),
  });
  const runNow = useMutation({
    mutationFn: () => orderOffloadingService.autoRun(),
    onSuccess: (r: any) => {
      if (!r.ran) toast(r.reason === "DISABLED" ? "Automatic offloading is switched off." : "Another run is already in progress.");
      else if (!r.result) toast.success("Nothing eligible to offload right now.");
      else setResult(r.result);
      qc.invalidateQueries({ queryKey: ["offload-packages"] }); qc.invalidateQueries({ queryKey: ["offload-runs"] }); qc.invalidateQueries({ queryKey: ["offload-auto-preview"] }); qc.invalidateQueries({ queryKey: ["offload-overview"] });
    },
    onError: (e: unknown) => toast.error(apiErrorMessage(e, "The run failed. No order data was changed.")),
  });

  const storage = overview.data?.storage;
  const counts = overview.data?.counts;
  return (
    <div className="space-y-4">
      {storage && !storage.writable && <Alert type="error" showIcon title="Package storage is not writable" description={`${storage.error ?? ""} Offloading will fail safely (nothing is removed) until this is fixed.`} />}
      {settings.isError && <Alert type="error" showIcon title="Could not load settings" description={apiErrorMessage(settings.error, "Missing the “orders.offload” permission?")} />}
      <div className="admin-card space-y-4">
        <div className="flex items-center gap-3">
          <Switch checked={form.enabled} onChange={(enabled) => setForm((f) => ({ ...f, enabled }))} />
          <span className="font-medium">Automatic offloading {form.enabled ? "on" : "off"}</span>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <label className="text-sm">Offload orders untouched for at least{" "}
            <InputNumber min={30} max={3650} value={form.minAgeDays} onChange={(v) => setForm((f) => ({ ...f, minAgeDays: Number(v) || 30 }))} /> days
          </label>
          <label className="text-sm">Orders per package{" "}
            <InputNumber min={1} max={500} value={form.batchSize} onChange={(v) => setForm((f) => ({ ...f, batchSize: Number(v) || 1 }))} />
          </label>
        </div>
        <p className="text-xs text-text-muted">The minimum is 30 days. Only completed, cancelled, returned, refunded or failed-delivery orders with settled payments are taken. Pending, processing and shipped orders are never offloaded.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="primary" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate()}>Save settings</Button>
          <Popconfirm title="Run an automatic pass now?" description="Uses the saved settings (must be switched on). Creates one verified package and offloads its orders." disabled={dirty} onConfirm={() => runNow.mutate()}>
            <Button disabled={dirty || !settings.data?.enabled} loading={runNow.isPending}>Run now</Button>
          </Popconfirm>
        </div>
        {preview.data && (
          <p className="text-sm">
            Next pass would take <b>{preview.data.nextBatchSize}</b> order(s); <b>{preview.data.eligibleCount}</b>{preview.data.cappedAt500 ? "+" : ""} eligible out of {preview.data.candidatesChecked} checked.
            {!preview.data.enabled && " (Automatic offloading is currently off, so nothing runs by itself.)"}
          </p>
        )}
        {counts && <p className="text-xs text-text-muted">{counts.offloadedOrders} order(s) currently offloaded · packages: {Object.entries(counts.packages ?? {}).map(([k, v]) => `${k.toLowerCase().replace(/_/g, " ")} ${v}`).join(", ") || "none"}</p>}
      </div>
      <div className="admin-card">
        <h3 className="mb-2 font-medium">Recent runs</h3>
        <Table
          size="small"
          rowKey="id"
          loading={runs.isFetching}
          dataSource={runs.data ?? []}
          pagination={false}
          scroll={{ x: "max-content" }}
          columns={[
            { title: "When", dataIndex: "finishedAt", render: dt },
            { title: "Kind", dataIndex: "kind", render: (v: string) => <Tag>{v}</Tag> },
            { title: "Result", dataIndex: "status", render: (v: string) => <Tag color={v === "SUCCESS" ? "green" : v === "PARTIAL" ? "orange" : v === "FAILED" ? "red" : "default"}>{v}</Tag> },
            { title: "Requested", dataIndex: "requested" },
            { title: "Succeeded", dataIndex: "succeeded" },
            { title: "Skipped", dataIndex: "skipped" },
            { title: "Failed", dataIndex: "failed" },
          ]}
          locale={{ emptyText: "No runs yet." }}
        />
      </div>
      <ResultModal result={result} kind="create" onClose={() => setResult(null)} />
    </div>
  );
}
