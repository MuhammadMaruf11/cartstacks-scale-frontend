/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { Table } from "antd";
import { useAttributeCategories, useDeleteAttributeCategory } from "@/hooks/useAttributes";

const AttributeCategoryTable = () => {
  const { data, isLoading } = useAttributeCategories({ page: 1, limit: 50 });
  const { mutate: deleteCategory } = useDeleteAttributeCategory();

  const categories = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Group",
      dataIndex: "name",
      key: "name",
      render: (text: string) => <span className="font-medium text-text-secondary">{text}</span>,
    },
    {
      title: "Attributes",
      key: "attributes",
      render: (_: any, record: any) => record._count?.attributes ?? 0,
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            isActive ? "bg-tertiary/10 text-tertiary" : "bg-surface-muted text-text-secondary"
          }`}
        >
          {isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/products/attribute-categories/${record.id}`}
          onDelete={() => deleteCategory(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="overflow-x-auto rounded-lg border border-border-subtle">
      <Table
        columns={columns}
        dataSource={categories}
        loading={isLoading}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        className="border-0"
        rowClassName="hover:bg-surface-bg transition-colors duration-150"
      />
    </div>
  );
};

export default AttributeCategoryTable;
