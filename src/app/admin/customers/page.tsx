"use client";

import { useState } from "react";
import { Table, Input, Tag, Select, Empty } from "antd";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";
import type { SorterResult } from "antd/es/table/interface";
import { useRouter } from "next/navigation";
import { useCustomers } from "@/hooks/useCustomers";
import { usePermissions } from "@/hooks/usePermissions";
import { customerIdentity, customerOrdersHref, formatTaka, sortParamsFromTable } from "@/lib/customerOrders";
import CustomerAvatar from "./_components/CustomerAvatar";

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  /** users.image (any stored picture URL); null/absent -> initials avatar. */
  image?: string | null;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalOrders?: number;
  completedOrders?: number;
  totalSpending: number;
}

export default function AdminCustomersPage() {
  const router = useRouter();
  const { hasPermission } = usePermissions();
  // the count links to the history, which needs orders.view on the server too; without it the count is plain text
  const canOpenHistory = hasPermission("orders.view");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<ReturnType<typeof sortParamsFromTable>>({});
  const [hasOrders, setHasOrders] = useState<"true" | "false" | undefined>(undefined);
  const limit = 20;

  const { data, isLoading, isFetching } = useCustomers({
    page,
    limit,
    search: search || undefined,
    hasOrders,
    ...sort,
  });
  const customers: CustomerRow[] = data?.data?.data ?? data?.data ?? [];
  const total: number = data?.data?.meta?.total ?? data?.meta?.total ?? customers.length;

  const sortOrderFor = (field: string) => (sort.sortBy === field ? (sort.sortOrder === "asc" ? "ascend" : "descend") : null);

  const columns: ColumnsType<CustomerRow> = [
    {
      title: "Customer",
      dataIndex: "name",
      key: "name",
      sorter: true,
      sortOrder: sortOrderFor("name"),
      render: (_: string, r) => {
        const id = customerIdentity(r);
        return (
          <div className="flex items-center gap-3 min-w-0 max-w-64">
            <CustomerAvatar customer={r} size={40} />
            <span className="font-medium truncate" title={id.name}>
              {id.name}
            </span>
          </div>
        );
      },
    },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
      render: (_: string | null | undefined, r) => {
        const { phone } = customerIdentity(r);
        return phone ? <span className="whitespace-nowrap">{phone}</span> : <span className="text-gray-400">No phone</span>;
      },
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      render: (_: string, r) => {
        const { email } = customerIdentity(r);
        return email ? (
          <span className="block max-w-64 truncate" title={email}>
            {email}
          </span>
        ) : (
          <span className="text-gray-400">No email</span>
        );
      },
    },
    {
      title: "Orders",
      dataIndex: "orderCount",
      key: "orderCount",
      align: "center",
      sorter: true,
      sortOrder: sortOrderFor("orderCount"),
      render: (v: number, r) => {
        const count = Number(v ?? 0);
        const label = (
          <span title={`${r.completedOrders ?? 0} completed of ${count} total`}>{count}</span>
        );
        if (!canOpenHistory || count === 0) return <span className="text-gray-500">{label}</span>;
        return (
          <a
            href={customerOrdersHref(r.id)}
            className="font-semibold text-blue-600 hover:underline"
            onClick={(e) => {
              // open the Order History section instead of the row's default navigation
              e.preventDefault();
              e.stopPropagation();
              router.push(customerOrdersHref(r.id));
            }}
          >
            {label}
          </a>
        );
      },
    },
    {
      title: "Completed",
      dataIndex: "completedOrders",
      key: "completedOrders",
      align: "center",
      render: (v?: number) => Number(v ?? 0),
    },
    {
      title: "Registered",
      dataIndex: "createdAt",
      key: "createdAt",
      sorter: true,
      sortOrder: sortOrderFor("createdAt"),
      render: (v: string) => new Date(v).toLocaleDateString(),
    },
    {
      title: "Total Spending",
      dataIndex: "totalSpending",
      key: "totalSpending",
      align: "right",
      render: (v: number) => formatTaka(v),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (active: boolean) => <Tag color={active ? "green" : "red"}>{active ? "Active" : "Inactive"}</Tag>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Customers</h1>
          <p className="admin-page-desc">Registered customers and their order counts. Click the count to open the order history.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            allowClear
            placeholder="All customers"
            className="min-w-40"
            value={hasOrders}
            onChange={(v) => {
              setHasOrders(v);
              setPage(1);
            }}
            options={[
              { value: "true", label: "With orders" },
              { value: "false", label: "Without orders" },
            ]}
          />
          <Input.Search
            placeholder="Search by name, email, or phone"
            allowClear
            className="max-w-xs"
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <div className="admin-card">
        <Table<CustomerRow>
          rowKey="id"
          columns={columns}
          dataSource={customers}
          loading={isLoading || isFetching}
          scroll={{ x: "max-content" }}
          locale={{ emptyText: <Empty description={search || hasOrders ? "No customers match these filters" : "No customers yet"} /> }}
          onRow={(record) => ({
            onClick: () => router.push(`/admin/customers/${record.id}`),
            className: "cursor-pointer",
          })}
          onChange={(_p: TablePaginationConfig, _f, sorter, extra) => {
            // pagination clicks are handled by pagination.onChange; only a sort change resets to page 1
            if (extra?.action !== "sort") return;
            const s = Array.isArray(sorter) ? sorter[0] : (sorter as SorterResult<CustomerRow>);
            setSort(sortParamsFromTable(typeof s?.field === "string" ? s.field : undefined, s?.order));
            setPage(1);
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            onChange: setPage,
            showSizeChanger: false,
          }}
        />
      </div>
    </div>
  );
}
