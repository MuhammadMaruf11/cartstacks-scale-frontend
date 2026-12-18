"use client";

import React from "react";
import { Table, Button, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { EyeOutlined, FileTextOutlined } from "@ant-design/icons";
import Image from "next/image";
import { useRouter } from "next/navigation";
import GlobalTableActions from "@/app/admin/_components/common/GlobalTableActionBtn";

export interface InventoryRow {
  id: string;
  productName: string;
  variant?: string;
  image?: string | null;
  sellingPrice: number;
  quantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

interface InventoryTableProps {
  data: InventoryRow[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number, pageSize: number) => void;
}

const InventoryTable: React.FC<InventoryTableProps> = ({
  data,
  loading,
  total,
  page,
  pageSize,
  onPageChange,
}) => {
  const router = useRouter();

  const columns: ColumnsType<InventoryRow> = [
    {
      title: "Picture",
      dataIndex: "image",
      key: "image",
      width: 80,
      align: "center",
      render: (url: string | null) => (
        <Image
          width={40}
          height={40}
          src={url || "/placeholder-product.png"}
          alt="product"
          className="w-10 h-10 object-cover rounded mx-auto border border-border-subtle"
        />
      ),
    },
    {
      title: "Name",
      dataIndex: "productName",
      key: "productName",
      width: 220,
      render: (name: string, record) => (
        <div>
          <div>{name}</div>
          {record.variant && (
            <div className="text-xs text-text-secondary/70">{record.variant}</div>
          )}
        </div>
      ),
    },
    {
      title: "Selling Price",
      dataIndex: "sellingPrice",
      key: "sellingPrice",
      width: 130,
      render: (price: number) => `৳ ${price.toLocaleString("en-BD")}`,
    },
    {
      title: "Stock",
      dataIndex: "quantity",
      key: "quantity",
      width: 100,
    },
    {
      title: "Status",
      key: "status",
      width: 130,
      render: (_, record) =>
        record.quantity === 0 ? (
          <Tag color="red">Out of stock</Tag>
        ) : record.isLowStock ? (
          <Tag color="orange">Low stock</Tag>
        ) : (
          <Tag color="green">In stock</Tag>
        ),
    },
    {
      title: "Action",
      key: "action",
      width: 130,
      fixed: "right",
      align: "center",
      render: (_, record) => (
        <div className="flex items-center justify-center gap-1">
          <Button
            variant="filled"
            color="blue"
            onClick={() => router.push(`/admin/inventory/stock/${record.id}`)}
            className="px-2"
            icon={<EyeOutlined />}
            title="View Details"
          />
          <Button
            variant="filled"
            color="green"
            onClick={() =>
              router.push(`/admin/inventory/stock/ledger/${record.id}`)
            }
            className="px-2"
            icon={<FileTextOutlined />}
            title="View Ledger"
          />
        </div>
      ),
    },
  ];

  return (
    <div id="inventory-table">
      <GlobalTableActions
        tableId="inventory-table"
        fileName="inventory-report"
        title="Inventory Report"
      />
      <Table
        columns={columns}
        dataSource={data}
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: onPageChange,
        }}
        rowKey="id"
        scroll={{ x: 900 }}
      />
    </div>
  );
};

export default InventoryTable;
