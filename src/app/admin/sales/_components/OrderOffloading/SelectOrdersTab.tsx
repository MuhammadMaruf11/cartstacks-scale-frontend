/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useRef, useState } from "react";
import { Alert, Button, Input, Modal, Select, Table, Tag, Tooltip } from "antd";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { useDebounce } from "@/hooks/useDebounce";
import { reasonLabel, selectableForOffload } from "@/lib/orderOffloading";
import { orderOffloadingService } from "@/services/orderOffloadingService";
import ResultModal from "./ResultModal";

const taka = (v: unknown) => `৳${Number(v).toLocaleString("en-BD")}`;
const MAX = 500;
const STATUSES = ["COMPLETED", "CANCELLED", "RETURNED", "REFUNDED", "FAILED_DELIVERY", "PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED"];

// Manual selection. The server decides eligibility (and re-checks it at removal time); this screen only shows its verdicts.
// Active orders (pending / processing / shipped ...) are listed so it is clear why they cannot be offloaded, but cannot be ticked
// for "Export & offload". "Export only" works for any order and removes nothing.
export default function SelectOrdersTab() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | undefined>("COMPLETED");
  const [search, setSearch] = useState("");
  const [olderThan, setOlderThan] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<any | null>(null);
  const debounced = useDebounce(search, 400);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["offload-orders", page, status, debounced, olderThan],
    queryFn: () => orderOffloadingService.orders({ page, limit: 25, status, search: debounced || undefined, olderThan: olderThan || undefined }),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const rows: any[] = data?.data ?? [];

  const run = useMutation({
    mutationFn: ({ offload }: { offload: boolean }) => orderOffloadingService.create(selected, offload),
    onSuccess: (r) => {
      setResult(r);
      setSelected([]);
      qc.invalidateQueries({ queryKey: ["offload-orders"] });
      qc.invalidateQueries({ queryKey: ["offload-packages"] });
      qc.invalidateQueries({ queryKey: ["offload-overview"] });
    },
    onError: (e: unknown) => toast.error(apiErrorMessage(e, "The request failed. No order data was changed.")),
  });

  // eligibility of every order seen so far, so a selection that spans pages is still judged correctly
  const elig = useRef(new Map<string, boolean>());
  rows.forEach((r) => elig.current.set(r.id, r.eligible));
  const { ok, blocked } = selectableForOffload(selected.map((id) => ({ id, eligible: elig.current.get(id) === true })), selected);
  const confirmOffload = () =>
    Modal.confirm({
      title: `Export and offload ${selected.length} order${selected.length === 1 ? "" : "s"}?`,
      width: 520,
      content: (
        <div className="space-y-2 text-sm">
          <p>A verified package is created and stored on the server first. Only after it passes verification are the orders’ line items removed from the database.</p>
          <p>Order numbers, totals, payments, invoices and history stay. You can restore any order later from the package.</p>
          {blocked.length > 0 && <p className="text-orange-600">{blocked.length} selected order(s) are not eligible and will be skipped.</p>}
        </div>
      ),
      okText: "Export & offload",
      onOk: () => run.mutateAsync({ offload: true }).catch(() => undefined),
    });

  return (
    <div className="space-y-3">
      <Alert type="info" showIcon title="Only completed or otherwise finished orders can be offloaded. Pending, processing and shipped orders are never offloaded, and orders touched in the last 30 days are kept." />
      <div className="flex flex-wrap items-center gap-2">
        <Select allowClear placeholder="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} style={{ width: 180 }} options={STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, " ") }))} />
        <Input.Search allowClear placeholder="Order no., customer, phone" value={search} onChange={(ev) => { setSearch(ev.target.value); setPage(1); }} style={{ width: 240 }} />
        <label className="flex items-center gap-1 text-sm">Created before <Input type="date" value={olderThan} onChange={(ev) => { setOlderThan(ev.target.value); setPage(1); }} style={{ width: 160 }} /></label>
        <div className="ml-auto flex gap-2">
          <Tooltip title="Creates a verified package you can download. Removes nothing from the database."><Button disabled={selected.length === 0 || selected.length > MAX} loading={run.isPending} onClick={() => run.mutate({ offload: false })}>Export only ({selected.length})</Button></Tooltip>
          <Button type="primary" danger disabled={ok.length === 0 || selected.length > MAX} loading={run.isPending} onClick={confirmOffload}>Export & offload ({ok.length})</Button>
        </div>
      </div>
      {selected.length > MAX && <Alert type="warning" showIcon title={`A package holds at most ${MAX} orders; deselect some.`} />}
      {isError && <Alert type="error" showIcon title="Could not load orders" description={apiErrorMessage(error, "Missing the “orders.offload” permission?")} />}
      <Table
        size="small"
        rowKey="id"
        loading={isFetching}
        dataSource={rows}
        scroll={{ x: "max-content" }}
        rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as string[]), preserveSelectedRowKeys: true }}
        pagination={{ current: page, pageSize: 25, total: data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        columns={[
          { title: "Order", dataIndex: "orderNumber", render: (v: string) => <b>{v}</b> },
          { title: "Created", dataIndex: "createdAt", render: (v: string) => new Date(v).toLocaleDateString() },
          { title: "Customer", dataIndex: "customerName" },
          { title: "Platform", dataIndex: "platform", render: (v?: string) => v ?? "Website" },
          { title: "Status", dataIndex: "status", render: (v: string) => <Tag>{v.replace(/_/g, " ")}</Tag> },
          { title: "Payment", dataIndex: "paymentStatus" },
          { title: "Items", dataIndex: "itemCount" },
          { title: "Total", dataIndex: "total", render: taka },
          {
            title: "Offload",
            render: (_: unknown, r: any) =>
              r.eligible ? (
                <Tag color="green">Eligible{r.autoEligible ? "" : " (manual only)"}</Tag>
              ) : (
                <Tooltip title={r.reasons.map((x: any) => x.message).join(" ")}><Tag color="orange">{reasonLabel(r.reasons[0]?.code)}</Tag></Tooltip>
              ),
          },
        ]}
        locale={{ emptyText: "No orders match." }}
      />
      <ResultModal result={result} kind="create" onClose={() => setResult(null)} />
    </div>
  );
}
