"use client";

import { useState } from "react";
import { Alert, Skeleton, Table } from "antd";
import { useAccountingSales } from "@/hooks/useAccounting";
import type { Period, SalesBucket } from "@/services/accountingService";
import { PeriodFilter } from "../_components/PeriodFilter";
import { STATUS_LABEL, bdt } from "../_components/format";

const ROWS: { key: string; label: string; pick: (b: SalesBucket) => number; indent?: boolean; strong?: boolean }[] = [
  { key: "orders", label: "Orders", pick: (b) => b.orders },
  { key: "gross", label: "Gross product amount", pick: (b) => b.grossProductAmount },
  { key: "disc", label: "Discounts", pick: (b) => b.discounts },
  { key: "coupon", label: "of which coupons", pick: (b) => b.couponDiscounts, indent: true },
  { key: "other", label: "of which other discounts", pick: (b) => b.otherDiscounts, indent: true },
  { key: "net", label: "Net sales (goods − discounts)", pick: (b) => b.netSales, strong: true },
  { key: "delivery", label: "Delivery charges", pick: (b) => b.deliveryCharges },
  { key: "fee", label: "Platform fees (before COD fee)", pick: (b) => b.platformFees },
  { key: "codfee", label: "COD fees", pick: (b) => b.codFees },
  { key: "value", label: "Order value (total)", pick: (b) => b.orderValue, strong: true },
];

export default function AccountingSalesPage() {
  const [period, setPeriod] = useState<Period>({});
  const { data, isLoading, isError } = useAccountingSales(period);

  const dataSource = ROWS.map((r) => ({
    key: r.key,
    label: r.label,
    indent: r.indent,
    strong: r.strong,
    completed: data ? r.pick(data.completed) : 0,
    booked: data ? r.pick(data.booked) : 0,
    excluded: data ? r.pick(data.excluded) : 0,
    isCount: r.key === "orders",
  }));
  const cell = (v: number, row: { isCount: boolean; strong?: boolean }) => (
    <span className={row.strong ? "font-semibold" : undefined}>{row.isCount ? v : bdt(v)}</span>
  );

  return (
    <div className="space-y-4">
      <PeriodFilter value={period} onChange={setPeriod} serverPeriod={data?.period} />
      <Alert
        type="info"
        showIcon
        title="Cancelled, failed-delivery, returned and refunded orders are never counted as sales; they are listed separately below."
      />
      {isError && <Alert type="error" showIcon title="Could not load the sales report." />}
      {isLoading || !data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <>
          <div className="admin-card">
            <h2 className="admin-section-title mb-2">Sales by component</h2>
            <Table
              size="small"
              pagination={false}
              scroll={{ x: 560 }}
              dataSource={dataSource}
              columns={[
                { title: "", dataIndex: "label", render: (v: string, r) => <span style={{ paddingLeft: r.indent ? 16 : 0 }}>{v}</span> },
                { title: "Completed (delivered)", dataIndex: "completed", align: "right", render: (v: number, r) => cell(v, r) },
                { title: "Booked (open + delivered)", dataIndex: "booked", align: "right", render: (v: number, r) => cell(v, r) },
                { title: "Excluded", dataIndex: "excluded", align: "right", render: (v: number, r) => cell(v, r) },
              ]}
            />
            <p className="mt-2 text-xs text-text-secondary/70">
              Order value = product amount − discounts + delivery + platform fee + COD fee. Orders placed before the platform fee existed show ৳0.00 fee; orders placed after the COD fee was introduced carry a COD fee instead of a platform fee.
            </p>
          </div>

          <div className="admin-card">
            <h2 className="admin-section-title mb-2">Excluded orders by status</h2>
            <Table
              size="small"
              pagination={false}
              locale={{ emptyText: "No excluded orders in this period" }}
              dataSource={Object.entries(data.excludedByStatus).map(([status, b]) => ({ key: status, status, ...b }))}
              columns={[
                { title: "Status", dataIndex: "status", render: (s: string) => STATUS_LABEL[s] ?? s },
                { title: "Orders", dataIndex: "orders", align: "right" },
                { title: "Order value", dataIndex: "orderValue", align: "right", render: (v: number) => bdt(v) },
              ]}
            />
          </div>

          <div className="admin-card">
            <h2 className="admin-section-title mb-2">All orders in the period by status</h2>
            <Table
              size="small"
              pagination={false}
              dataSource={Object.entries(data.ordersByStatus).map(([status, orders]) => ({ key: status, status, orders }))}
              columns={[
                { title: "Status", dataIndex: "status", render: (s: string) => STATUS_LABEL[s] ?? s },
                { title: "Orders", dataIndex: "orders", align: "right" },
              ]}
            />
          </div>
        </>
      )}
    </div>
  );
}
