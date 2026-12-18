/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag } from "antd";
import Link from "next/link";
import { useNewsletterCampaigns } from "@/hooks/useNewsletter";

const STATUS_COLOR: Record<string, string> = {
  PENDING: "default",
  PROCESSING: "processing",
  COMPLETED: "green",
  COMPLETED_WITH_ERRORS: "warning",
  PAUSED: "orange",
};

export default function NewsletterCampaignTable() {
  const { data, isLoading } = useNewsletterCampaigns({ page: 1, limit: 50 });
  const campaigns = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Subject",
      key: "subject",
      render: (_: any, record: any) => (
        <Link href={`/admin/settings/newsletter/${record.id}`} className="font-semibold text-text-secondary hover:underline">
          {record.subject}
        </Link>
      ),
    },
    {
      title: "Channel",
      dataIndex: "channel",
      key: "channel",
      render: (c: string) => <Tag>{c === "WHATSAPP" ? "WhatsApp" : c === "SMS" ? "SMS" : "Email"}</Tag>,
    },
    { title: "Total Recipients", dataIndex: "totalRecipients", key: "totalRecipients" },
    {
      title: "Sent / Failed",
      key: "sentFailed",
      render: (_: any, record: any) => (
        <span>
          <span className="text-tertiary">{record.sentCount} accepted</span>
          {record.failedCount > 0 && <span className="text-badge-discount"> · {record.failedCount} failed</span>}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => <Tag color={STATUS_COLOR[status] ?? "default"}>{status.replace(/_/g, " ")}</Tag>,
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (date: string) => new Date(date).toLocaleString(),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <Table dataSource={campaigns} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: "max-content" }} />
    </div>
  );
}
