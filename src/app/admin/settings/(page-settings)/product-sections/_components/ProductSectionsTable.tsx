/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag, Skeleton } from "antd";
import { useProductSections } from "@/hooks/useProductSections";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";

export default function ProductSectionTable() {
  const { sections, isLoading, deleteSection } = useProductSections();

  const columns = [
    {
      title: "Section Title",
      dataIndex: "title",
      key: "title",
      render: (text: string) => (
        <span className="font-semibold text-text-secondary">{text}</span>
      ),
    },
    {
      title: "Filter Type",
      dataIndex: "filterType",
      key: "filterType",
      render: (type: string) => <Tag color="blue">{type.toUpperCase()}</Tag>,
    },
    {
      title: "Sort Index",
      dataIndex: "sortIndex",
      key: "sortIndex",
      sorter: (a: any, b: any) => a.sortIndex - b.sortIndex,
      render: (sort: number) => <Tag color="cyan">Position #{sort}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => (
        <Tag color={status === "active" ? "green" : "default"}>
          {status.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/product-sections/${record.id}`}
          onDelete={() => deleteSection(record.id)}
        />
      ),
    },
  ];

  if (isLoading) return <Skeleton active paragraph={{ rows: 6 }} />;

  return (
    <Table
      dataSource={sections}
      columns={columns}
      rowKey="id"
      className="border border-border-subtle rounded-xl overflow-hidden"
    />
  );
}
