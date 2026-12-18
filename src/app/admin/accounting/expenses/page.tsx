"use client";

import { useState } from "react";
import { Alert, Button, Segmented, Select, Table, Tag } from "antd";
import { EditOutlined, PlusOutlined, StopOutlined } from "@ant-design/icons";
import { useAccountingMeta, useExpenses } from "@/hooks/useAccounting";
import { usePermissions } from "@/hooks/usePermissions";
import type { Expense, Period } from "@/services/accountingService";
import { ExportButton } from "../_components/ExportButton";
import { PeriodFilter } from "../_components/PeriodFilter";
import { StatCard } from "../_components/StatCard";
import { CATEGORY_LABEL, bdt } from "../_components/format";
import { ExpenseFormModal } from "./_components/ExpenseFormModal";
import { VoidExpenseModal } from "./_components/VoidExpenseModal";

type Status = "ACTIVE" | "VOIDED" | "ALL";

export default function ExpensesPage() {
  const { hasPermission } = usePermissions();
  const { data: meta } = useAccountingMeta();
  const [period, setPeriod] = useState<Period>({});
  const [category, setCategory] = useState<string | undefined>();
  const [method, setMethod] = useState<string | undefined>();
  const [status, setStatus] = useState<Status>("ACTIVE");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [form, setForm] = useState<{ open: boolean; expense: Expense | null }>({ open: false, expense: null });
  const [voiding, setVoiding] = useState<Expense | null>(null);

  const { data, isLoading, isFetching, isError } = useExpenses({ ...period, category, method, status, page, limit });
  const canCreate = hasPermission("accounting.expenses.create");
  const canUpdate = hasPermission("accounting.expenses.update");
  const canVoid = hasPermission("accounting.expenses.void");
  const reset = () => setPage(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PeriodFilter value={period} onChange={(p) => { setPeriod(p); reset(); }} serverPeriod={data?.period} />
        <div className="flex flex-wrap items-center gap-2">
          <Select allowClear placeholder="Category" style={{ width: 180 }} value={category} onChange={(v) => { setCategory(v); reset(); }}
            options={(meta?.expenseCategories ?? []).map((c) => ({ value: c, label: CATEGORY_LABEL(c) }))} />
          <Select allowClear placeholder="Method" style={{ width: 120 }} value={method} onChange={(v) => { setMethod(v); reset(); }}
            options={(meta?.expenseMethods ?? []).map((m) => ({ value: m, label: m }))} />
          <Segmented<Status> value={status} onChange={(v) => { setStatus(v); reset(); }}
            options={[{ label: "Active", value: "ACTIVE" }, { label: "Voided", value: "VOIDED" }, { label: "All", value: "ALL" }]} />
          <ExportButton dataset="expenses" params={{ from: period.from, to: period.to, category, method, status }} />
          {canCreate && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm({ open: true, expense: null })}>Add expense</Button>
          )}
        </div>
      </div>

      {isError && <Alert type="error" showIcon title="Could not load expenses." />}

      {data && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatCard label="Active expenses (this filter)" value={bdt(data.totals.activeAmount)} hint="Voided entries are never counted" />
          {data.totals.byCategory.slice(0, 2).map((c) => (
            <StatCard key={c.category} label={CATEGORY_LABEL(c.category)} value={bdt(c.amount)} hint={`${c.count} entries`} />
          ))}
        </div>
      )}

      <Table
        size="small"
        rowKey="id"
        loading={isLoading || isFetching}
        scroll={{ x: 960 }}
        dataSource={data?.data ?? []}
        pagination={{
          current: page, pageSize: limit, total: data?.meta.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100],
          onChange: (p, ps) => { setPage(ps !== limit ? 1 : p); setLimit(ps); },
        }}
        columns={[
          { title: "Date", dataIndex: "expenseDate", render: (d: string) => String(d).slice(0, 10) },
          { title: "Category", dataIndex: "category", render: CATEGORY_LABEL },
          { title: "Description", dataIndex: "description", ellipsis: true },
          { title: "Method", dataIndex: "method" },
          { title: "Reference", dataIndex: "reference", render: (v: string | null) => v ?? "—" },
          { title: "Amount", dataIndex: "amount", align: "right", render: (v: number | string, r: Expense) => (r.status === "VOIDED" ? <s>{bdt(v)}</s> : <strong>{bdt(v)}</strong>) },
          { title: "By", dataIndex: "createdBy", render: (c: Expense["createdBy"]) => c?.name ?? "—" },
          {
            title: "Status",
            dataIndex: "status",
            render: (s: string, r: Expense) => (s === "VOIDED" ? <Tag color="default" title={r.voidReason ?? undefined}>Voided</Tag> : <Tag color="green">Active</Tag>),
          },
          {
            title: "",
            key: "actions",
            render: (_: unknown, r: Expense) =>
              r.status === "ACTIVE" ? (
                <div className="flex gap-1">
                  {canUpdate && <Button size="small" icon={<EditOutlined />} aria-label="Edit expense" onClick={() => setForm({ open: true, expense: r })} />}
                  {canVoid && <Button size="small" danger icon={<StopOutlined />} aria-label="Void expense" onClick={() => setVoiding(r)} />}
                </div>
              ) : null,
          },
        ]}
      />

      <ExpenseFormModal
        open={form.open}
        expense={form.expense}
        meta={meta}
        onClose={() => setForm({ open: false, expense: null })}
      />
      <VoidExpenseModal expense={voiding} onClose={() => setVoiding(null)} />
    </div>
  );
}
