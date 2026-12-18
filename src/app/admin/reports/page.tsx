"use client";

import { useState } from "react";
import { Tabs, DatePicker, Table, Tag, Skeleton, Empty, Alert } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs, { Dayjs } from "dayjs";
import {
  useSalesReport,
  useOrderReport,
  useProductReport,
  useInventoryReport,
  useCustomerReport,
  usePurchaseReport,
} from "@/hooks/useReports";

const { RangePicker } = DatePicker;

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="admin-card">
      <p className="text-sm text-text-secondary/70">{label}</p>
      <p className="text-2xl font-bold text-text-secondary mt-1">{value}</p>
    </div>
  );
}

function money(v: number) {
  return `৳${Number(v ?? 0).toLocaleString("en-BD")}`;
}

function SalesReportTab() {
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const { data, isLoading } = useSalesReport(
    range ? { from: range[0].toISOString(), to: range[1].toISOString() } : undefined,
  );
  const report = data?.data ?? data;

  return (
    <div className="space-y-4">
      <RangePicker
        onChange={(vals) => setRange(vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null)}
      />
      {isLoading ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !report ? (
        <Empty description="No sales data available yet" />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Total Sales" value={money(report.totalSales)} />
            <StatCard label="Order Count" value={report.orderCount} />
            <StatCard label="Avg. Order Value" value={money(report.averageOrderValue)} />
            <StatCard label="Delivered Sales" value={money(report.deliveredSales?.amount)} />
            <StatCard
              label="Cancelled Sales"
              value={`${money(report.cancelledSales?.amount)} (${report.cancelledSales?.count})`}
            />
            <StatCard
              label="Refunded Amount"
              value={`${money(report.refundedAmount?.amount)} (${report.refundedAmount?.count})`}
            />
          </div>
        </>
      )}
    </div>
  );
}

function OrderReportTab() {
  const { data, isLoading } = useOrderReport();
  const report = data?.data ?? data;

  if (isLoading) return <Skeleton active paragraph={{ rows: 4 }} />;
  if (!report) return <Empty description="No order data available yet" />;

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="admin-card">
        <h3 className="font-semibold mb-3">Orders by Status</h3>
        <div className="space-y-2">
          {Object.entries(report.byStatus ?? {}).map(([status, count]) => (
            <div key={status} className="flex justify-between text-sm">
              <span className="text-text-secondary/80">{status}</span>
              <span className="font-semibold">{String(count)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="admin-card">
        <h3 className="font-semibold mb-3">Payment Status Breakdown</h3>
        <div className="space-y-2">
          {Object.entries(report.paymentStatusBreakdown ?? {}).map(([status, count]) => (
            <div key={status} className="flex justify-between text-sm">
              <span className="text-text-secondary/80">{status}</span>
              <span className="font-semibold">{String(count)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProductReportTab() {
  const { data, isLoading } = useProductReport();
  const report = data?.data ?? data;

  const columns: ColumnsType<any> = [
    { title: "Product", dataIndex: "name", key: "name" },
    { title: "Quantity Sold", dataIndex: "totalSold", key: "totalSold", align: "center" },
    { title: "Revenue", dataIndex: "revenue", key: "revenue", align: "right", render: money },
  ];

  return (
    <div className="admin-card">
      <h3 className="font-semibold mb-3">Best-Selling Products</h3>
      <Table
        rowKey="productId"
        columns={columns}
        dataSource={report?.bestSelling ?? []}
        loading={isLoading}
        pagination={false}
        scroll={{ x: "max-content" }}
      />
    </div>
  );
}

function InventoryReportTab() {
  const { data, isLoading } = useInventoryReport();
  const report = data?.data ?? data;

  if (isLoading) return <Skeleton active paragraph={{ rows: 4 }} />;
  if (!report) return <Empty description="No inventory data available yet" />;

  const ledgerColumns: ColumnsType<any> = [
    { title: "Product", dataIndex: "productName", key: "productName" },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      render: (t: string) => <Tag color={t === "IN" ? "green" : "orange"}>{t}</Tag>,
    },
    { title: "Quantity", dataIndex: "quantity", key: "quantity", align: "center" },
    { title: "Reason", dataIndex: "reason", key: "reason" },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (v: string) => new Date(v).toLocaleString(),
    },
  ];

  const lowStockColumns: ColumnsType<any> = [
    { title: "Product", dataIndex: "productName", key: "productName" },
    { title: "Variant", dataIndex: "variant", key: "variant" },
    { title: "Stock Left", dataIndex: "stockLeft", key: "stockLeft", align: "center" },
    { title: "Threshold", dataIndex: "threshold", key: "threshold", align: "center" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Inventory at Purchase Cost" value={money(report.stockValuation?.atCost)} />
        <StatCard label="Units Missing Purchase Cost" value={report.stockValuation?.unitsMissingPurchaseCost ?? 0} />
        <StatCard label="Out of Stock Items" value={report.outOfStockCount} />
        <StatCard label="Low Stock Items" value={report.lowStock?.length ?? 0} />
      </div>
      <div className="admin-card">
        <h3 className="font-semibold mb-3">Low Stock Products</h3>
        <Table
          rowKey="inventoryId"
          columns={lowStockColumns}
          dataSource={report.lowStock ?? []}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      </div>
      <div className="admin-card">
        <h3 className="font-semibold mb-3">Recent Stock Movements</h3>
        <Table
          rowKey="id"
          columns={ledgerColumns}
          dataSource={report.recentStockMovements ?? []}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      </div>
    </div>
  );
}

function CustomerReportTab() {
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const { data, isLoading } = useCustomerReport(
    range ? { from: range[0].toISOString(), to: range[1].toISOString() } : undefined,
  );
  const report = data?.data ?? data;

  const columns: ColumnsType<any> = [
    { title: "Name", dataIndex: "name", key: "name" },
    { title: "Email", dataIndex: "email", key: "email" },
    { title: "Orders", dataIndex: "orderCount", key: "orderCount", align: "center" },
    { title: "Total Spent", dataIndex: "totalSpent", key: "totalSpent", align: "right", render: money },
  ];

  return (
    <div className="space-y-4">
      <RangePicker
        onChange={(vals) => setRange(vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null)}
      />
      {isLoading ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !report ? (
        <Empty description="No customer data available yet" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Total Customers" value={report.totalCustomers} />
            <StatCard label="New Customers (range)" value={report.newCustomers} />
          </div>
          <div className="admin-card">
            <h3 className="font-semibold mb-3">Top Customers by Spend</h3>
            <Table
              rowKey="customerId"
              columns={columns}
              dataSource={report.topCustomers ?? []}
              pagination={false}
              scroll={{ x: "max-content" }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function PurchaseReportTab() {
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const { data, isLoading } = usePurchaseReport(
    range ? { from: range[0].toISOString(), to: range[1].toISOString() } : undefined,
  );
  const report = data?.data ?? data;

  const columns: ColumnsType<any> = [
    { title: "Purchase No", dataIndex: "purchaseNumber", key: "purchaseNumber" },
    { title: "Supplier", dataIndex: "supplierName", key: "supplierName", render: (v) => v || "-" },
    {
      title: "Items",
      key: "items",
      render: (_: any, r: any) =>
        r.items?.map((i: any) => `${i.productName} x${i.quantity}`).join(", ") || "-",
    },
    { title: "Total Amount", dataIndex: "totalAmount", key: "totalAmount", align: "right", render: money },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (v: string) => new Date(v).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-4">
      <RangePicker
        onChange={(vals) => setRange(vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null)}
      />
      {isLoading ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !report ? (
        <Empty description="No purchase data available yet" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Total Purchase Amount" value={money(report.totalPurchaseAmount)} />
            <StatCard label="Purchase Count" value={report.purchaseCount} />
          </div>
          {!report.purchasesComplete && (
            <Alert
              type="info"
              showIcon
              title={`Showing the latest ${report.purchasesReturned ?? report.purchases?.length ?? 0} purchases; totals cover all ${report.purchaseCount} purchases in this period.`}
            />
          )}
          <div className="admin-card">
            <h3 className="font-semibold mb-3">Recent Purchases</h3>
            <Table
              rowKey="id"
              columns={columns}
              dataSource={report.purchases ?? []}
              pagination={false}
              scroll={{ x: "max-content" }}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <div className="space-y-4">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Reports</h1>
        <p className="admin-page-desc">
          All figures below are derived from real orders, inventory, and customer data.
        </p>
</div>
      </div>

      <Tabs
        defaultActiveKey="sales"
        items={[
          { key: "sales", label: "Sales", children: <SalesReportTab /> },
          { key: "orders", label: "Orders", children: <OrderReportTab /> },
          { key: "products", label: "Products", children: <ProductReportTab /> },
          { key: "inventory", label: "Inventory", children: <InventoryReportTab /> },
          { key: "customers", label: "Customers", children: <CustomerReportTab /> },
          { key: "purchases", label: "Purchases", children: <PurchaseReportTab /> },
        ]}
      />
    </div>
  );
}
