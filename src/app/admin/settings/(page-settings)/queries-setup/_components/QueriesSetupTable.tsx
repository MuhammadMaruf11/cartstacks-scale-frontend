/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag } from "antd";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { useQueriesList, useDeleteQuery } from "@/hooks/useQueriesAdmin";

// This manages FAQ entries (the backend's Query model is question/answer
// based) — mapped from the previous mock's title/description/date/status
// shape, which the schema doesn't support.
export default function QueriesSetupTable() {
  const { data, isLoading } = useQueriesList({ page: 1, limit: 100 });
  const { mutate: deleteQuery } = useDeleteQuery();

  const queries = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Question",
      dataIndex: "question",
      key: "question",
      render: (text: string) => <span className="font-semibold text-text-secondary">{text}</span>,
    },
    {
      title: "Answer",
      dataIndex: "answer",
      key: "answer",
      render: (text: string) => <span className="text-text-secondary/80 text-xs line-clamp-2 max-w-sm">{text}</span>,
    },
    {
      title: "Sort Order",
      dataIndex: "sortOrder",
      key: "sortOrder",
      sorter: (a: any, b: any) => a.sortOrder - b.sortOrder,
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"}>{isActive ? "ACTIVE" : "INACTIVE"}</Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/queries-setup/${record.id}`}
          onDelete={() => deleteQuery(record.id)}
        />
      ),
    },
  ];

  return (
    <Table
      dataSource={queries}
      loading={isLoading}
      columns={columns}
      rowKey="id"
      className="admin-card overflow-hidden"
    />
  );
}
