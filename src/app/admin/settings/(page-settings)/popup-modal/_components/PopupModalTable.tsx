/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { Table } from "antd";
import { usePopupModals, useDeletePopupModal } from "@/hooks/usePopupModal";

export default function PopupModalTable() {
  const { data, isLoading } = usePopupModals({ page: 1, limit: 50 });
  const { mutate: deletePopup } = useDeletePopupModal();

  const popups = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "#",
      key: "index",
      width: 60,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: "Title",
      dataIndex: "title",
      key: "title",
      render: (title: string) => <span className="font-semibold text-text-secondary">{title || "—"}</span>,
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <span
          className={`px-3 py-1 text-xs font-semibold rounded-full border ${
            isActive
              ? "bg-tertiary/10 text-tertiary border-tertiary/20"
              : "bg-surface-muted text-text-secondary/70 border-border-subtle"
          }`}
        >
          {isActive ? "Active" : "Inactive"}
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
          editPath={`/admin/settings/popup-modal/${record.id}`}
          onDelete={() => deletePopup(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <Table dataSource={popups} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 10 }} />
    </div>
  );
}
