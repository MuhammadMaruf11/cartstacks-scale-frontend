/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Table, Input, Popconfirm } from "antd";

interface Subscriber {
  id: string;
  email: string;
  createdAt: string;
}

interface SubscriberTableProps {
  subscribers: Subscriber[];
  onDelete: (id: string) => void;
}

export default function SubscriberTable({
  subscribers,
  onDelete,
}: SubscriberTableProps) {
  const [searchText, setSearchText] = useState("");

  const filteredData = subscribers.filter((sub) =>
    sub.email.toLowerCase().includes(searchText.toLowerCase()),
  );

  const columns = [
    {
      title: "#",
      key: "index",
      width: 70,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: "Email Address",
      dataIndex: "email",
      key: "email",
      sorter: (a: Subscriber, b: Subscriber) => a.email.localeCompare(b.email),
      render: (email: string) => (
        <span className="font-medium text-text-secondary">{email}</span>
      ),
    },
    {
      title: "Subscribed Date",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (date: string) => (date ? new Date(date).toLocaleDateString() : "—"),
    },
    {
      title: "Status",
      key: "status",
      render: () => (
        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-tertiary/10 text-tertiary border border-tertiary/20">
          Subscribed
        </span>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_: any, record: Subscriber) => (
        <Popconfirm
          title="Delete subscriber"
          description="Are you sure you want to remove this email?"
          onConfirm={() => onDelete(record.id)}
          okText="Yes"
          cancelText="No"
          okButtonProps={{ className: "bg-primary" }}
        >
          <button className="text-badge-discount hover:text-badge-discount font-medium text-sm transition-colors">
            Delete
          </button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <div className="p-4 border-b border-border-subtle flex items-center justify-between">
        <Input
          placeholder="Search by email..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="max-w-xs py-2 rounded-lg"
          allowClear
        />
        <span className="text-sm text-text-secondary/70 font-medium">
          Total: {filteredData.length} subscribers
        </span>
      </div>

      <Table
        dataSource={filteredData}
        columns={columns}
        rowKey="id"
        pagination={{ pageSize: 10 }}
      />
    </div>
  );
}
