"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { Table, Tag, Skeleton, Descriptions, Select, Empty, Alert } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCustomerDetail, useCustomerOrders } from "@/hooks/useCustomers";
import { usePermissions } from "@/hooks/usePermissions";
import { courierLabel, customerIdentity, formatTaka, orderDetailsHref, type CourierInfo } from "@/lib/customerOrders";
import CustomerAvatar from "../_components/CustomerAvatar";
import { STATUS_TAG_COLOR, STATUS_TO_LABEL, PAYMENT_TAG_COLOR, getStatusDisplayLabel } from "../../sales/_components/types/orderStatusMap";

interface CustomerOrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  total: number;
  paidAmount: number;
  dueAmount: number;
  courier: CourierInfo | null;
}

const STATUS_OPTIONS = Object.keys(STATUS_TO_LABEL).map((k) => ({ value: k, label: getStatusDisplayLabel(STATUS_TO_LABEL[k]) }));
const PAYMENT_OPTIONS = Object.keys(PAYMENT_TAG_COLOR).map((k) => ({ value: k, label: k.replace("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) }));

export default function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { hasPermission } = usePermissions();
  // the history endpoint needs orders.view as well as customers.view (enforced by the server; this only hides the section)
  const canViewOrders = hasPermission("orders.view");

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | undefined>();
  const [paymentStatus, setPaymentStatus] = useState<string | undefined>();
  const limit = 10;

  const { data, isLoading } = useCustomerDetail(id);
  const customer = data?.data ?? data;
  const history = useCustomerOrders(id, { page, limit, status, paymentStatus }, { enabled: !!customer && canViewOrders });
  const orders: CustomerOrderRow[] = history.data?.data?.data ?? history.data?.data ?? [];
  const meta = history.data?.data?.meta ?? history.data?.meta;
  const filtered = !!status || !!paymentStatus;

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (!customer) {
    return <div className="admin-card">Customer not found.</div>;
  }

  const identity = customerIdentity(customer);

  const columns: ColumnsType<CustomerOrderRow> = [
    { title: "Order No", dataIndex: "orderNumber", key: "orderNumber", render: (v: string) => <span className="font-medium">{v}</span> },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (v: string) => new Date(v).toLocaleDateString(),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (v: string) => {
        const label = STATUS_TO_LABEL[v] ?? v;
        return <Tag color={STATUS_TAG_COLOR[label] ?? "default"}>{getStatusDisplayLabel(label)}</Tag>;
      },
    },
    {
      title: "Payment",
      dataIndex: "paymentStatus",
      key: "paymentStatus",
      render: (v: string) => <Tag color={PAYMENT_TAG_COLOR[v] ?? "default"}>{v}</Tag>,
    },
    { title: "Total", dataIndex: "total", key: "total", align: "right", render: (v: number) => formatTaka(v) },
    { title: "Paid", dataIndex: "paidAmount", key: "paidAmount", align: "right", render: (v: number) => formatTaka(v) },
    {
      title: "Due",
      dataIndex: "dueAmount",
      key: "dueAmount",
      align: "right",
      render: (v: number) => <span className={Number(v) > 0 ? "text-red-600" : undefined}>{formatTaka(v)}</span>,
    },
    {
      title: "Courier",
      dataIndex: "courier",
      key: "courier",
      render: (c: CourierInfo | null) => courierLabel(c),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1 flex items-center gap-4">
          <CustomerAvatar customer={customer} size={72} />
          <div className="min-w-0">
            <h1 className="admin-page-title break-words">{identity.name}</h1>
            <div className="mt-1 space-y-0.5 text-sm text-slate-600">
              <div className="break-all">
                <span className="text-slate-400">Email: </span>
                {identity.email ? <a href={`mailto:${identity.email}`}>{identity.email}</a> : <span className="text-gray-400">No email</span>}
              </div>
              <div>
                <span className="text-slate-400">Phone: </span>
                {identity.phone ? <a href={`tel:${identity.phone.replace(/[^\d+]/g, "")}`}>{identity.phone}</a> : <span className="text-gray-400">No phone</span>}
              </div>
            </div>
          </div>
        </div>
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small" className="w-full lg:w-auto">
          <Descriptions.Item label="Address" span={2}>
            {customer.address || "-"}
          </Descriptions.Item>
          <Descriptions.Item label="Registered">{new Date(customer.createdAt).toLocaleDateString()}</Descriptions.Item>
          <Descriptions.Item label="Status">
            <Tag color={customer.isActive ? "green" : "red"}>{customer.isActive ? "Active" : "Inactive"}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Total Orders">{customer.totalOrders ?? customer.orderCount ?? 0}</Descriptions.Item>
          <Descriptions.Item label="Completed Orders">{customer.completedOrders ?? 0}</Descriptions.Item>
          <Descriptions.Item label="Total Spending" span={2}>
            {formatTaka(customer.totalSpending)}
          </Descriptions.Item>
        </Descriptions>
      </div>

      <div className="admin-card" id="orders">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="admin-section-title !mb-0">Order History</h2>
          {canViewOrders && (
            <div className="flex flex-wrap gap-2">
              <Select
                allowClear
                placeholder="Order status"
                className="min-w-40"
                value={status}
                options={STATUS_OPTIONS}
                onChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
              />
              <Select
                allowClear
                placeholder="Payment status"
                className="min-w-40"
                value={paymentStatus}
                options={PAYMENT_OPTIONS}
                onChange={(v) => {
                  setPaymentStatus(v);
                  setPage(1);
                }}
              />
            </div>
          )}
        </div>

        {!canViewOrders ? (
          <Alert type="info" showIcon title="You do not have permission to view orders, so this customer's order history is hidden." />
        ) : history.isError ? (
          <Alert type="error" showIcon title="Could not load the order history." />
        ) : (
          // Clicking a row reuses the existing admin order-detail page rather than duplicating order-detail UI here.
          <Table<CustomerOrderRow>
            rowKey="id"
            columns={columns}
            dataSource={orders}
            loading={history.isLoading || history.isFetching}
            scroll={{ x: "max-content" }}
            locale={{
              emptyText: (
                <Empty description={filtered ? "No orders match these filters" : "This customer has not placed any orders yet"} />
              ),
            }}
            onRow={(record) => ({
              onClick: () => router.push(orderDetailsHref(record.id)),
              className: "cursor-pointer",
            })}
            pagination={{
              current: page,
              pageSize: limit,
              total: meta?.total ?? orders.length,
              onChange: setPage,
              showSizeChanger: false,
              hideOnSinglePage: true,
            }}
          />
        )}
      </div>
    </div>
  );
}
