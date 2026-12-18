/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { Table } from "antd";
import { useFlashSales, useDeleteFlashSale } from "@/hooks/useFlashSale";

export default function FlashSaleTable() {
  const { data, isLoading } = useFlashSales({ page: 1, limit: 50 });
  const { mutate: deleteFlashSale } = useDeleteFlashSale();

  const flashSales = data?.data?.data ?? data?.data ?? [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Active":
        return "bg-tertiary/10 text-tertiary border-tertiary/20";
      case "Upcoming":
        return "bg-badge-flash/10 text-badge-flash border-badge-flash/30";
      default:
        return "bg-surface-muted text-text-secondary/70 border-border-subtle";
    }
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 60,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: "Campaign Title",
      dataIndex: "title",
      key: "title",
      render: (title: string) => <span className="font-semibold text-text-secondary">{title}</span>,
    },
    {
      title: "Discount",
      key: "discount",
      render: (_: any, record: any) => (
        <span className="font-medium text-primary">
          {record.discountValue} {record.discountType === "PERCENTAGE" ? "% OFF" : "BDT OFF"}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => (
        <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${getStatusBadge(status)}`}>
          {status}
        </span>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 150,
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/flash-sale/${record.id}`}
          onDelete={() => deleteFlashSale(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <Table dataSource={flashSales} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 10 }} />
    </div>
  );
}
