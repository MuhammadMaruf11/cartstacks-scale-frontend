/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState } from "react";
import { Alert, Button, DatePicker, Input, Modal, Select, Table, Tag } from "antd";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";
import type { SorterResult } from "antd/es/table/interface";
import dayjs from "dayjs";
import { useEligibleInvoiceOrders, useGenerateInvoices } from "@/hooks/usePaymentsInvoices";
import { useOrderPlatforms } from "@/hooks/useOrders";
import { useDebounce } from "@/hooks/useDebounce";
import { generateResultsCsv, reportFileName } from "@/lib/invoiceSend";
import { saveBlob } from "@/lib/saveBlob";
import {
  ELIGIBLE_SORT_FIELDS,
  GENERATE_MAX_ORDERS,
  ORDER_STATUS_OPTIONS,
  PAGE_SIZE_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  applyFilterChange,
  applyTableChange,
  buildEligibleParams,
  clampSelection,
  generateButtonLabel,
  generateSummary,
  initialListState,
  problemRows,
  sortOrderFor,
  type EligibleOrderRow,
  type GenerateResult,
  type ListState,
} from "@/lib/invoiceList";

// PHASE 12C-A-F1 - "Generate invoices": pick from the orders that can be invoiced right now and issue their invoices.
// The server decides eligibility (invoice-issuing status, live, not offloaded, no invoice yet), runs the search / filters /
// sorting / paging, and judges every selected order again when generating - so an order that changed meanwhile is reported
// (skipped / already invoiced), never silently mishandled. Selection survives paging and filtering (up to 50 orders).

const ELIGIBLE_STATUS_OPTIONS = ORDER_STATUS_OPTIONS.filter((o) => o.value !== "CANCELLED");

const OUTCOME_COLOR: Record<string, string> = { CREATED: "green", EXISTS: "blue", SKIPPED: "orange", FAILED: "red" };

export default function GenerateInvoicesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, setState] = useState<ListState>({ ...initialListState(), sortBy: "createdAt", sortOrder: "desc" });
  const debouncedSearch = useDebounce(state.search, 350);
  const params = useMemo(() => buildEligibleParams({ ...state, search: debouncedSearch }), [state, debouncedSearch]);
  const [selected, setSelected] = useState<string[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [result, setResult] = useState<GenerateResult | null>(null);

  const { data, isLoading, isFetching, isError, refetch } = useEligibleInvoiceOrders(params, open && !result);
  const platforms = useOrderPlatforms();
  const generate = useGenerateInvoices();

  const payload = (data as any)?.data ?? data;
  const rows: EligibleOrderRow[] = Array.isArray(payload?.data) ? payload.data : [];
  const meta = payload?.meta ?? { total: 0, page: state.page, limit: state.pageSize };
  const rawPlatforms = (platforms.data as any)?.data ?? platforms.data;
  const platformList: Array<{ name: string }> = Array.isArray(rawPlatforms) ? rawPlatforms : Array.isArray(rawPlatforms?.data) ? rawPlatforms.data : [];

  const patch = (p: Partial<ListState>) => setState((s) => applyFilterChange(s, p));

  const reset = () => {
    setState({ ...initialListState(), sortBy: "createdAt", sortOrder: "desc" });
    setSelected([]);
    setTruncated(false);
    setResult(null);
  };
  const close = () => {
    onClose();
    reset();
  };

  const columns: ColumnsType<EligibleOrderRow> = [
    { title: "Order No", dataIndex: "orderNumber", key: "orderNumber", width: 140, sorter: true, sortOrder: sortOrderFor(state, "orderNumber") },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 120,
      sorter: true,
      sortOrder: sortOrderFor(state, "createdAt"),
      render: (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }),
    },
    {
      title: "Platform",
      key: "platform",
      width: 140,
      render: (_: unknown, r) => (
        <div className="leading-tight">
          <div>{r.platform.name}</div>
          {r.platform.orderId && r.platform.orderId !== r.orderNumber && <div className="text-xs text-text-secondary">{r.platform.orderId}</div>}
        </div>
      ),
    },
    {
      title: "Customer",
      key: "customerName",
      width: 170,
      sorter: true,
      sortOrder: sortOrderFor(state, "customerName"),
      render: (_: unknown, r) => (
        <div className="leading-tight">
          <div>{r.customerName}</div>
          <div className="text-xs text-text-secondary">{r.customerPhone}</div>
        </div>
      ),
    },
    { title: "Total", key: "total", width: 110, align: "right", sorter: true, sortOrder: sortOrderFor(state, "total"), render: (_: unknown, r) => `TK ${Number(r.total).toFixed(2)}` },
    { title: "Status", dataIndex: "status", key: "status", width: 130, render: (s: string) => ORDER_STATUS_OPTIONS.find((o) => o.value === s)?.label ?? s },
    { title: "Payment", dataIndex: "paymentStatus", key: "paymentStatus", width: 120, render: (s: string) => PAYMENT_STATUS_OPTIONS.find((o) => o.value === s)?.label ?? s },
  ];

  const onTableChange = (p: TablePaginationConfig, _f: unknown, sorter: SorterResult<EligibleOrderRow> | SorterResult<EligibleOrderRow>[]) => {
    const one = Array.isArray(sorter) ? sorter[0] : sorter;
    setState((s) => applyTableChange(s, { current: p.current, pageSize: p.pageSize }, one as any, ELIGIBLE_SORT_FIELDS));
  };

  // Ticking keeps ids from other pages / filters (preserveSelectedRowKeys) and never goes past the backend cap.
  const onSelect = (keys: React.Key[]) => {
    const c = clampSelection(keys.map(String));
    setSelected(c.ids);
    setTruncated(c.truncated);
  };

  const run = () =>
    generate.mutate(selected, {
      onSuccess: (res: any) => setResult((res?.data ?? res) as GenerateResult),
    });

  // ---------------------------------------------------------------------------------- result view
  if (result) {
    const problems = problemRows(result);
    return (
      <Modal open={open} onCancel={close} title="Invoices generated" width={720} footer={
          <div className="flex justify-end gap-2">
            {/* 12CE: every order of the run with its result and reason, as a CSV */}
            <Button onClick={() => saveBlob(new Blob([generateResultsCsv(result.results)], { type: "text/csv;charset=utf-8" }), reportFileName("generate"))}>Download report (CSV)</Button>
            <Button type="primary" onClick={close}>Done</Button>
          </div>
        } destroyOnHidden>
        <Alert
          type={result.failed ? "error" : result.skipped ? "warning" : "success"}
          showIcon
          title={generateSummary(result)}
          description={result.created ? "Open an invoice from the list to preview it or download its PDF." : undefined}
        />
        {problems.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm max-h-64 overflow-auto">
            {problems.map((p) => (
              <li key={p.orderId}>
                <Tag color={OUTCOME_COLOR[p.outcome]}>{p.outcome === "FAILED" ? "Failed" : "Skipped"}</Tag>
                <strong>{p.orderNumber ?? p.orderId}</strong> — {p.reason}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onCancel={close}
      title="Generate invoices"
      width={1000}
      destroyOnHidden
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-text-secondary">
            {selected.length} selected (max {GENERATE_MAX_ORDERS})
            {truncated && <span className="text-orange-600"> — selection limited to {GENERATE_MAX_ORDERS} orders</span>}
          </span>
          <div className="flex gap-2">
            {selected.length > 0 && <Button onClick={() => { setSelected([]); setTruncated(false); }}>Clear selection</Button>}
            <Button onClick={close}>Cancel</Button>
            <Button type="primary" disabled={!selected.length} loading={generate.isPending} onClick={run}>
              {generateButtonLabel(selected.length)}
            </Button>
          </div>
        </div>
      }
    >
      <p className="text-sm text-text-secondary mb-3">
        Orders that are confirmed (or beyond) and have no invoice yet. Orders that already have an invoice, pending, cancelled, deleted or offloaded orders are not listed.
      </p>
      <div className="flex flex-wrap gap-2 mb-3">
        <Input.Search
          allowClear
          className="!w-64"
          placeholder="Order no, platform order id, customer, phone"
          value={state.search}
          onChange={(e) => setState((s) => applyFilterChange(s, { search: e.target.value }))}
        />
        <Select allowClear placeholder="Order status" className="!w-40" value={state.orderStatus} onChange={(v) => patch({ orderStatus: v })} options={[...ELIGIBLE_STATUS_OPTIONS]} />
        <Select allowClear placeholder="Payment status" className="!w-40" value={state.paymentStatus} onChange={(v) => patch({ paymentStatus: v })} options={[...PAYMENT_STATUS_OPTIONS]} />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Platform"
          className="!w-40"
          loading={platforms.isLoading}
          value={state.platform}
          onChange={(v) => patch({ platform: v })}
          options={platformList.map((p) => ({ value: p.name, label: p.name }))}
        />
        <DatePicker.RangePicker
          allowClear
          value={[state.dateFrom ? dayjs(state.dateFrom) : null, state.dateTo ? dayjs(state.dateTo) : null]}
          onChange={(v) => patch({ dateFrom: v?.[0] ? v[0].format("YYYY-MM-DD") : undefined, dateTo: v?.[1] ? v[1].format("YYYY-MM-DD") : undefined })}
        />
      </div>

      {isError && (
        <Alert type="error" showIcon className="mb-3" title="Could not load orders." action={<Button size="small" onClick={() => refetch()}>Retry</Button>} />
      )}

      <Table<EligibleOrderRow>
        size="small"
        columns={columns}
        dataSource={rows}
        rowKey="id"
        loading={isLoading || isFetching}
        scroll={{ x: 900 }}
        onChange={onTableChange as any}
        locale={{ emptyText: "No orders are waiting for an invoice." }}
        rowSelection={{
          selectedRowKeys: selected,
          preserveSelectedRowKeys: true,
          onChange: onSelect,
          // at the cap, other rows cannot be ticked (already ticked ones can still be unticked)
          getCheckboxProps: (r) => ({ disabled: selected.length >= GENERATE_MAX_ORDERS && !selected.includes(r.id) }),
        }}
        pagination={{
          current: meta.page,
          pageSize: meta.limit,
          total: meta.total,
          showSizeChanger: true,
          pageSizeOptions: PAGE_SIZE_OPTIONS.map(String),
          showTotal: (t, [from, to]) => (t ? `${from}-${to} of ${t}` : "0 orders"),
        }}
      />
    </Modal>
  );
}
