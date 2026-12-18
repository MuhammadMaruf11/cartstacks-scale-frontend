/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag } from "antd";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { useContactAddresses, useDeleteContactAddress } from "@/hooks/useContactAdmin";

export default function ContactAddressTable() {
  const { data, isLoading } = useContactAddresses();
  const { mutate: deleteAddress } = useDeleteContactAddress();

  const addresses = data?.data ?? [];

  const columns = [
    {
      title: "Label",
      dataIndex: "label",
      key: "label",
      render: (text: string) => <span className="font-semibold text-text-secondary">{text}</span>,
    },
    {
      title: "Address",
      dataIndex: "address",
      key: "address",
      render: (text: string) => <span className="text-text-secondary/80 text-xs">{text}</span>,
    },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
      render: (phone: string) => phone || "—",
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      render: (email: string) => email || "—",
    },
    {
      title: "Primary",
      dataIndex: "isPrimary",
      key: "isPrimary",
      render: (isPrimary: boolean) => (
        <Tag color={isPrimary ? "green" : "default"}>{isPrimary ? "PRIMARY" : "—"}</Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/contact-address/${record.id}`}
          onDelete={() => deleteAddress(record.id)}
        />
      ),
    },
  ];

  return (
    <Table
      dataSource={addresses}
      columns={columns}
      loading={isLoading}
      rowKey="id"
      className="border border-border-subtle rounded-xl overflow-hidden"
    />
  );
}
