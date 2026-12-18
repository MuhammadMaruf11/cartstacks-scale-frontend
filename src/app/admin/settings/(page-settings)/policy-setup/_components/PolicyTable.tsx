/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag } from "antd";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { usePolicies, useDeletePolicy } from "@/hooks/usePolicies";

export default function PolicyTable() {
  const { data, isLoading } = usePolicies();
  const { mutate: deletePolicy } = useDeletePolicy();

  const policies = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Policy Key",
      dataIndex: "type",
      key: "type",
      render: (type: string) => (
        <span className="font-bold text-text-secondary capitalize">{type}</span>
      ),
    },
    {
      title: "URL",
      dataIndex: "type",
      key: "url",
      render: (type: string) => (
        <Tag color="blue" className="font-mono">
          /policy/{type}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/policy-setup/${record.id}`}
          onDelete={() => deletePolicy(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <Table dataSource={policies} columns={columns} loading={isLoading} rowKey="id" />
    </div>
  );
}
