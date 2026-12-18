/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Alert, Button, Drawer, Dropdown, Input, Popconfirm, Select, Table, Tag } from "antd";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { useDebounce } from "@/hooks/useDebounce";
import { usePermissions } from "@/hooks/usePermissions";
import {
  canOffloadRemaining, canRestoreEntry, canRestorePackage, ENTRY_STATUS_VIEW, formatBytes, hasDownload, PACKAGE_STATUS_VIEW, shortHash,
  type EntryStatus, type PackageStatus,
} from "@/lib/orderOffloading";
import { orderOffloadingService } from "@/services/orderOffloadingService";
import ResultModal from "./ResultModal";

const dt = (v?: string | null) => (v ? new Date(v).toLocaleString() : "—");
const day = (v?: string | null) => (v ? new Date(v).toLocaleDateString() : "—");

// The archive index: one row per package (id/code, orders, dates, counts, checksum, status) with download, verify, offload
// remaining and restore. Restore needs the separate `orders.offload_restore` permission (the server enforces it too).
export default function PackagesTab() {
  const qc = useQueryClient();
  const { hasPermission } = usePermissions();
  const canRestore = hasPermission("orders.offload_restore");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [result, setResult] = useState<{ kind: "create" | "restore"; data: any } | null>(null);
  const debounced = useDebounce(search, 400);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["offload-packages", page, status, debounced],
    queryFn: () => orderOffloadingService.packages({ page, limit: 20, status, search: debounced || undefined }),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["offload-packages"] });
    qc.invalidateQueries({ queryKey: ["offload-package"] });
    qc.invalidateQueries({ queryKey: ["offload-orders"] });
    qc.invalidateQueries({ queryKey: ["offload-overview"] });
  };
  const onErr = (e: unknown) => toast.error(apiErrorMessage(e, "The request failed. No order data was changed."));

  const verify = useMutation({
    mutationFn: (id: string) => orderOffloadingService.verify(id),
    onSuccess: (r: any) => {
      if (r.ok) toast.success(`Package verified${r.warnings?.length ? ` (${r.warnings.length} warning${r.warnings.length === 1 ? "" : "s"})` : ""}`);
      else toast.error(`Verification FAILED: ${r.errors?.[0]?.message ?? "the package is damaged"}`, { duration: 9000 });
      refresh();
    },
    onError: onErr,
  });
  const offloadRest = useMutation({ mutationFn: (id: string) => orderOffloadingService.offloadRemaining(id), onSuccess: (r) => { setResult({ kind: "create", data: r }); refresh(); }, onError: onErr });
  const restore = useMutation({
    mutationFn: ({ id, orderIds }: { id: string; orderIds?: string[] }) => orderOffloadingService.restore(id, orderIds),
    onSuccess: (r) => { setResult({ kind: "restore", data: r }); refresh(); },
    onError: onErr,
  });

  const download = async (r: any, kind: "zip" | "orders" | "items" | "payments") => {
    const res = kind === "zip" ? await orderOffloadingService.download(r.id, r.code) : await orderOffloadingService.downloadCsv(r.id, r.code, kind);
    if (!res.ok) toast.error(res.message, { duration: 9000 });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select allowClear placeholder="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} style={{ width: 200 }} options={(Object.keys(PACKAGE_STATUS_VIEW) as PackageStatus[]).map((value) => ({ value, label: PACKAGE_STATUS_VIEW[value].label }))} />
        <Input.Search allowClear placeholder="Package code or order no." value={search} onChange={(ev) => { setSearch(ev.target.value); setPage(1); }} style={{ width: 260 }} />
      </div>
      {isError && <Alert type="error" showIcon title="Could not load packages" description={apiErrorMessage(error, "Missing the “orders.offload” permission?")} />}
      <Table
        size="small"
        rowKey="id"
        loading={isFetching}
        dataSource={data?.data ?? []}
        scroll={{ x: "max-content" }}
        pagination={{ current: page, pageSize: 20, total: data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        columns={[
          { title: "Package", dataIndex: "code", render: (v: string, r: any) => <a className="font-mono" onClick={() => setOpenId(r.id)}>{v}</a> },
          { title: "Created", dataIndex: "createdAt", render: dt },
          { title: "By", dataIndex: "trigger", render: (v: string) => <Tag>{v === "AUTO" ? "Automatic" : "Manual"}</Tag> },
          { title: "Status", dataIndex: "status", render: (v: PackageStatus, r: any) => <Tag color={PACKAGE_STATUS_VIEW[v]?.color} title={v === "FAILED" ? (r.error ?? undefined) : PACKAGE_STATUS_VIEW[v]?.hint}>{PACKAGE_STATUS_VIEW[v]?.label ?? v}</Tag> },
          { title: "Orders", dataIndex: "orderCount" },
          { title: "Items", dataIndex: "itemCount" },
          { title: "Payments", dataIndex: "paymentCount" },
          { title: "Order dates", render: (_: unknown, r: any) => (r.dateFrom ? `${day(r.dateFrom)} – ${day(r.dateTo)}` : "—") },
          { title: "Size", dataIndex: "sizeBytes", render: formatBytes },
          { title: "SHA-256", dataIndex: "sha256", render: (v?: string | null) => <span className="font-mono text-xs" title={v ?? undefined}>{shortHash(v)}</span> },
          {
            title: "Actions",
            fixed: "right" as const,
            render: (_: unknown, r: any) => (
              <div className="flex flex-wrap gap-1">
                {hasDownload(r.status) && (
                  <Dropdown.Button
                    size="small"
                    onClick={() => download(r, "zip")}
                    menu={{ items: [{ key: "orders", label: "Orders CSV" }, { key: "items", label: "Order items CSV" }, { key: "payments", label: "Payments CSV" }], onClick: ({ key }) => download(r, key as any) }}
                  >
                    ZIP
                  </Dropdown.Button>
                )}
                {hasDownload(r.status) && <Button size="small" loading={verify.isPending && verify.variables === r.id} onClick={() => verify.mutate(r.id)}>Verify</Button>}
                <Button size="small" onClick={() => setOpenId(r.id)}>Details</Button>
              </div>
            ),
          },
        ]}
        locale={{ emptyText: "No packages yet." }}
      />
      <PackageDrawer
        id={openId}
        onClose={() => setOpenId(null)}
        canRestore={canRestore}
        busy={restore.isPending || offloadRest.isPending}
        onRestore={(id, orderIds) => restore.mutate({ id, orderIds })}
        onOffloadRest={(id) => offloadRest.mutate(id)}
      />
      {result && <ResultModal result={result.data} kind={result.kind} onClose={() => setResult(null)} />}
    </div>
  );
}

function PackageDrawer({ id, onClose, canRestore, busy, onRestore, onOffloadRest }: { id: string | null; onClose: () => void; canRestore: boolean; busy: boolean; onRestore: (id: string, orderIds?: string[]) => void; onOffloadRest: (id: string) => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const { data, isFetching } = useQuery({ queryKey: ["offload-package", id], queryFn: () => orderOffloadingService.detail(id as string), enabled: !!id, retry: false });
  const status = data?.status as PackageStatus | undefined;
  const entries: any[] = data?.entries ?? [];
  return (
    <Drawer open={!!id} onClose={() => { setSel([]); onClose(); }} width={760} title={data ? `Package ${data.code}` : "Package"} loading={isFetching && !data}>
      {data && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Tag color={PACKAGE_STATUS_VIEW[status as PackageStatus]?.color}>{PACKAGE_STATUS_VIEW[status as PackageStatus]?.label}</Tag>
            <span className="text-text-muted">{PACKAGE_STATUS_VIEW[status as PackageStatus]?.hint}</span>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <dt className="text-text-muted">Package ID</dt><dd className="font-mono text-xs break-all">{data.id}</dd>
            <dt className="text-text-muted">SHA-256</dt><dd className="font-mono text-xs break-all">{data.sha256 ?? "—"}</dd>
            <dt className="text-text-muted">Created</dt><dd>{dt(data.createdAt)}</dd>
            <dt className="text-text-muted">Last verified</dt><dd>{dt(data.verifiedAt)}</dd>
            <dt className="text-text-muted">Counts</dt><dd>{data.orderCount} orders · {data.itemCount} items · {data.paymentCount} payments · {data.eventCount} events</dd>
            <dt className="text-text-muted">Size</dt><dd>{formatBytes(data.sizeBytes)}</dd>
          </dl>
          {data.error && <Alert type="error" showIcon title={data.error} />}
          <div className="flex flex-wrap gap-2">
            {canOffloadRemaining(status as PackageStatus) && (
              <Popconfirm title="Offload the remaining orders of this package?" description="The package is re-verified first. Each order is re-checked and skipped if it changed." onConfirm={() => onOffloadRest(data.id)}>
                <Button danger loading={busy}>Offload remaining</Button>
              </Popconfirm>
            )}
            {canRestorePackage(status as PackageStatus) && canRestore && (
              <>
                <Popconfirm title="Restore every offloaded order of this package?" description="Orders already restored are skipped. Nothing is duplicated." onConfirm={() => onRestore(data.id)}>
                  <Button type="primary" loading={busy}>Restore full package</Button>
                </Popconfirm>
                <Button disabled={sel.length === 0} loading={busy} onClick={() => onRestore(data.id, sel)}>Restore selected ({sel.length})</Button>
              </>
            )}
            {canRestorePackage(status as PackageStatus) && !canRestore && <Alert type="info" showIcon title="Restoring needs the “orders.offload_restore” permission." />}
          </div>
          <Table
            size="small"
            rowKey="orderId"
            dataSource={entries}
            pagination={entries.length > 20 ? { pageSize: 20 } : false}
            scroll={{ x: "max-content" }}
            rowSelection={canRestore ? { selectedRowKeys: sel, onChange: (k) => setSel(k as string[]), getCheckboxProps: (r: any) => ({ disabled: !canRestoreEntry(r.status as EntryStatus) }) } : undefined}
            columns={[
              { title: "Order", dataIndex: "orderNumber", render: (v: string) => <b>{v}</b> },
              { title: "Status", dataIndex: "status", render: (v: EntryStatus) => <Tag color={ENTRY_STATUS_VIEW[v]?.color}>{ENTRY_STATUS_VIEW[v]?.label ?? v}</Tag> },
              { title: "Items", dataIndex: "itemCount" },
              { title: "Total", dataIndex: "total", render: (v: string) => `৳${Number(v).toLocaleString("en-BD")}` },
              { title: "Platform", dataIndex: "platformKey", render: (v?: string | null) => v ?? "Website" },
              { title: "Offloaded", dataIndex: "offloadedAt", render: dt },
              { title: "Restored", dataIndex: "restoredAt", render: dt },
              { title: "Note", dataIndex: "note", render: (v?: string | null) => (v ? <span className="text-xs">{v}</span> : null) },
            ]}
          />
        </div>
      )}
    </Drawer>
  );
}
