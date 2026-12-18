/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag } from "antd";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { useContactFormFields, useDeleteContactFormField } from "@/hooks/useContactAdmin";

export default function ContactFormTable() {
  const { data, isLoading } = useContactFormFields();
  const { mutate: deleteField } = useDeleteContactFormField();

  const fields = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Field Label",
      dataIndex: "label",
      key: "label",
      render: (text: string) => <span className="font-semibold text-text-secondary">{text}</span>,
    },
    {
      title: "Field Key",
      dataIndex: "fieldKey",
      key: "fieldKey",
      render: (key: string) => <Tag className="font-mono">{key}</Tag>,
    },
    {
      title: "Field Type",
      dataIndex: "type",
      key: "type",
      render: (type: string) => <Tag color="blue">{(type || "text").toUpperCase()}</Tag>,
    },
    {
      title: "Required",
      dataIndex: "required",
      key: "required",
      render: (req: boolean) => <Tag color={req ? "red" : "default"}>{req ? "REQUIRED" : "OPTIONAL"}</Tag>,
    },
    {
      title: "Sort Order",
      dataIndex: "sortOrder",
      key: "sortOrder",
      sorter: (a: any, b: any) => a.sortOrder - b.sortOrder,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/contact-form/${record.id}`}
          onDelete={() => deleteField(record.id)}
        />
      ),
    },
  ];

  return (
    <Table
      dataSource={fields}
      columns={columns}
      loading={isLoading}
      rowKey="id"
      className="border border-border-subtle rounded-xl overflow-hidden"
    />
  );
}
