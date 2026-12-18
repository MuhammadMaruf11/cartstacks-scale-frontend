"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Segmented, Select, Table, Tag, Tooltip } from "antd";
import { useTransactions } from "@/hooks/useAccounting";
import type { Period } from "@/services/accountingService";
import { ExportButton } from "../_components/ExportButton";
import { PeriodFilter } from "../_components/PeriodFilter";
import { SOURCE_LABEL, bdt } from "../_components/format";

type Type = "ALL" | "RECEIPT" | "REFUND";
const METHODS = ["COD", "BKASH", "NAGAD", "ROCKET", "BANK", "CARD"];

export default function TransactionsPage() {
  const [period, setPeriod] = useState<Period>({});
  const [type, setType] = useState<Type>("ALL");
  const [method, setMethod] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { data, isLoading, isFetching, isError } = useTransactions({ ...period, type, method, page, limit });

  const reset = () => setPage(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PeriodFilter value={period} onChange={(p) => { setPeriod(p); reset(); }} />
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<Type>
            value={type}
            onChange={(v) => { setType(v); reset(); }}
            options={[{ label: "All", value: "ALL" }, { label: "Receipts", value: "RECEIPT" }, { label: "Refunds", value: "REFUND" }]}
          />
          <Select
            allowClear
            placeholder="Method"
            style={{ width: 130 }}
            value={method}
            onChange={(v) => { setMethod(v); reset(); }}
            options={METHODS.map((m) => ({ value: m, label: m }))}
          />
          <ExportButton dataset="transactions" params={{ from: period.from, to: period.to, type, method }} />
        </div>
      </div>
      <Alert
        type="info"
        showIcon
        title="Money rows recorded in the payment ledger. A refund row means an admin recorded that money was returned — it is not proof that a provider sent it."
      />
      {isError && <Alert type="error" showIcon title="Could not load transactions." />}
      <Table
        size="small"
        rowKey="id"
        loading={isLoading || isFetching}
        scroll={{ x: 1100 }}
        dataSource={data?.data ?? []}
        pagination={{
          current: page, pageSize: limit, total: data?.meta.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100],
          onChange: (p, ps) => { setPage(ps !== limit ? 1 : p); setLimit(ps); },
        }}
        columns={[
          { title: "Recorded", dataIndex: "at", render: (d: string) => new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }) },
          { title: "Order", dataIndex: "orderNumber", render: (n: string, r) => <Link href={`/admin/sales/orders/${r.orderId}`} className="text-primary underline">{n}</Link> },
          { title: "Type", dataIndex: "type", render: (t: string) => <Tag color={t === "REFUND" ? "red" : "green"}>{t === "REFUND" ? "Refund" : "Receipt"}</Tag> },
          { title: "Method", dataIndex: "method" },
          {
            title: "Amount",
            dataIndex: "amount",
            align: "right",
            render: (v: number, r) =>
              r.countedAmount !== v ? (
                <Tooltip title="Legacy 'partially paid' marker: the amount received was never recorded, so it counts as ৳0.00 in totals.">
                  <span>{bdt(v)} <Tag>not counted</Tag></span>
                </Tooltip>
              ) : (
                bdt(v)
              ),
          },
          { title: "Platform fee part", dataIndex: "platformFeeAmount", align: "right", render: (v: number | null) => (v === null ? "—" : bdt(v)) },
          { title: "COD fee part", dataIndex: "codFeeAmount", align: "right", render: (v: number | null) => (v === null ? "—" : bdt(v)) },
          { title: "Reference", dataIndex: "reference", render: (v: string | null) => v ?? "—" },
          { title: "Reason", dataIndex: "reason", render: (v: string | null) => v ?? "—", ellipsis: true },
          { title: "Source", dataIndex: "source", render: (v: string | null) => (v ? SOURCE_LABEL[v] ?? v : "Earlier record") },
          { title: "Recorded by", dataIndex: "recordedBy", render: (v: string | null) => v ?? "—" },
        ]}
      />
    </div>
  );
}
