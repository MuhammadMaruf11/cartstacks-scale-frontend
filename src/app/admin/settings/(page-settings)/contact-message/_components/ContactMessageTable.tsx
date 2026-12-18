/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState } from "react";
import { Table, Button, Modal, Descriptions, Popconfirm, Input, Tag } from "antd";
import { EyeOutlined, DeleteOutlined, PrinterOutlined, SearchOutlined } from "@ant-design/icons";
import { useContactMessages, useDeleteContactMessage, useUpdateContactMessage } from "@/hooks/useContactAdmin";

// The schema stores each submission as a free-form `data` object (its shape
// follows whatever fields are defined in Contact Form Fields), so this reads
// common keys defensively rather than assuming fixed columns.
export default function ContactMessageTable() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useContactMessages({ page: 1, limit: 50, search: search || undefined });
  const { mutate: deleteMessage } = useDeleteContactMessage();
  const { mutate: markRead } = useUpdateContactMessage();

  const [selectedMessage, setSelectedMessage] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const messages = data?.data?.data ?? data?.data ?? [];

  const handleView = (record: any) => {
    setSelectedMessage(record);
    setIsModalOpen(true);
    if (!record.isRead) markRead({ id: record.id, data: { isRead: true } });
  };

  const columns = [
    {
      title: "Case #",
      dataIndex: "caseNumber",
      key: "caseNumber",
      render: (caseNumber: string) => <Tag color="blue">{caseNumber}</Tag>,
    },
    {
      title: "Name",
      key: "name",
      render: (_: any, record: any) => (
        <span className="font-semibold text-text-secondary">{record.data?.name || "—"}</span>
      ),
    },
    {
      title: "Email",
      key: "email",
      render: (_: any, record: any) => (
        <span className="text-text-secondary/80 text-xs">{record.data?.email || "—"}</span>
      ),
    },
    {
      title: "Message",
      key: "message",
      render: (_: any, record: any) => (
        <p className="text-text-secondary/70 text-xs line-clamp-2 max-w-xs">
          {record.data?.message || JSON.stringify(record.data)}
        </p>
      ),
    },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (date: string) => <span className="text-text-muted text-xs">{new Date(date).toLocaleString()}</span>,
    },
    {
      title: "Status",
      dataIndex: "isRead",
      key: "isRead",
      render: (isRead: boolean) => (
        <span className={isRead ? "text-text-muted" : "font-semibold text-primary"}>
          {isRead ? "Read" : "Unread"}
        </span>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: any) => (
        <div className="flex gap-2">
          <Button icon={<EyeOutlined />} onClick={() => handleView(record)} />
          <Popconfirm title="Delete this message?" onConfirm={() => deleteMessage(record.id)}>
            <Button danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="mb-4 max-w-xs">
        <Input
          placeholder="Search by case number..."
          prefix={<SearchOutlined className="text-text-muted" />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
        />
      </div>
      <Table
        dataSource={messages}
        columns={columns}
        loading={isLoading}
        rowKey="id"
        className="border border-border-subtle rounded-xl overflow-hidden shadow-sm"
      />
      <Modal
        title={
          <div className="flex justify-between items-center pr-8">
            <span className="text-lg font-bold">
              Case {selectedMessage?.caseNumber}
            </span>
            <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()} className="bg-primary">
              Print
            </Button>
          </div>
        }
        open={isModalOpen}
        onOk={() => setIsModalOpen(false)}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        centered
        width={600}
      >
        {selectedMessage && (
          <div className="py-4 space-y-4">
            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Case Number">
                {selectedMessage.caseNumber}
              </Descriptions.Item>
              {Object.entries(selectedMessage.data || {}).map(([key, value]) => (
                <Descriptions.Item key={key} label={key}>
                  {String(value)}
                </Descriptions.Item>
              ))}
              <Descriptions.Item label="Received">
                {new Date(selectedMessage.createdAt).toLocaleString()}
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Modal>
    </>
  );
}
