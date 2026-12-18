"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Segmented, Table, Tag } from "antd";
import { useCollections } from "@/hooks/useAccounting";
import type { Period } from "@/services/accountingService";
import { ExportButton } from "../_components/ExportButton";
import { PeriodFilter } from "../_components/PeriodFilter";
import { STATUS_LABEL, bdt } from "../_components/format";

type View = "ALL" | "OUTSTANDING" | "SETTLED";

export default function CollectionsPage() {
  const [period, setPeriod] = useState<Period>({});
  const [view, setView] = useState<View>("OUTSTANDING");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { data, isLoading, isFetching, isError } = useCollections({ ...period, view, page, limit });

  const exportParams = { from: period.from, to: period.to, view };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PeriodFilter value={period} onChange={(p) => { setPeriod(p); setPage(1); }} />
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<View>
            value={view}
            onChange={(v) => { setView(v); setPage(1); }}
            options={[{ label: "Outstanding", value: "OUTSTANDING" }, { label: "Settled", value: "SETTLED" }, { label: "All", value: "ALL" }]}
          />
          <ExportButton dataset="orders" params={exportParams} />
        </div>
      </div>
      <Alert
        type="info"
        showIcon
        title="Order value is not money received. 'Received' comes from recorded payments only; an order with no recorded payment is outstanding even if it is Delivered."
      />
      {isError && <Alert type="error" showIcon title="Could not load collections." />}
      <Table
        size="small"
        rowKey="orderId"
        loading={isLoading || isFetching}
        scroll={{ x: 1100 }}
        dataSource={data?.data ?? []}
        pagination={{
          current: page, pageSize: limit, total: data?.meta.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100],
          onChange: (p, ps) => { setPage(ps !== limit ? 1 : p); setLimit(ps); },
        }}
        columns={[
          { title: "Order", dataIndex: "orderNumber", render: (n: string, r) => <Link href={`/admin/sales/orders/${r.orderId}`} className="text-primary underline">{n}</Link> },
          { title: "Placed", dataIndex: "createdAt", render: (d: string) => new Date(d).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" }) },
          { title: "Status", dataIndex: "status", render: (s: string) => STATUS_LABEL[s] ?? s },
          { title: "Product", dataIndex: "productSubtotal", align: "right", render: bdt },
          { title: "Discount", dataIndex: "discount", align: "right", render: bdt },
          { title: "Delivery", dataIndex: "delivery", align: "right", render: bdt },
          { title: "Platform fee", dataIndex: "platformFee", align: "right", render: bdt },
          { title: "COD fee", dataIndex: "codFee", align: "right", render: bdt },
          { title: "Total", dataIndex: "total", align: "right", render: (v: number) => <strong>{bdt(v)}</strong> },
          { title: "Received", dataIndex: "received", align: "right", render: bdt },
          { title: "Refunded", dataIndex: "refunded", align: "right", render: bdt },
          { title: "Outstanding", dataIndex: "outstanding", align: "right", render: (v: number) => (v > 0 ? <Tag color="orange">{bdt(v)}</Tag> : bdt(0)) },
          { title: "COD", dataIndex: "isCod", render: (v: boolean) => (v ? "COD" : "—") },
        ]}
      />
    </div>
  );
}
