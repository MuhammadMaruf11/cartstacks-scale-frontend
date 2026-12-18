/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { Input, Select, Table, Tag } from "antd";
import { useNewsletterSuppressions, type Channel } from "@/hooks/useNewsletter";

const SOURCE: Record<string, string> = {
  unsubscribe_link: "Unsubscribe page",
  one_click: "Mail app one-click",
  admin: "Recorded by an admin",
};

// Everyone on this list is excluded from every marketing campaign, at audience build AND again right before each
// send. Only an explicit re-consent (with evidence) on the contact can lift an entry.
export default function NewsletterSuppressions() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [dSearch, setDSearch] = useState("");
  const [ch, setCh] = useState<Channel | undefined>();

  useEffect(() => {
    const t = setTimeout(() => { setDSearch(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isFetching, isError, refetch } = useNewsletterSuppressions({ page, limit: 20, search: dSearch || undefined, channel: ch });

  const columns: any[] = [
    { title: "Address / number", dataIndex: "target", render: (v: string) => <span className="break-all">{v}</span> },
    { title: "Channel", dataIndex: "channel", width: 110, render: (c: string) => <Tag>{c === "WHATSAPP" ? "WhatsApp" : c === "SMS" ? "SMS" : "Email"}</Tag> },
    { title: "Reason", dataIndex: "reason", width: 130, render: (r: string) => <Tag color={r === "ADMIN_BLOCK" ? "red" : "orange"}>{r === "ADMIN_BLOCK" ? "Blocked by admin" : "Unsubscribed"}</Tag> },
    { title: "How", dataIndex: "source", render: (s: string) => SOURCE[s] ?? s },
    { title: "When", dataIndex: "createdAt", render: (d: string) => new Date(d).toLocaleString() },
  ];

  return (
    <div className="admin-card space-y-3">
      <p className="text-sm text-text-secondary">
        These addresses and numbers opted out. They are never included in a marketing campaign, and imports, orders or the storefront form cannot re-subscribe them.
        To re-subscribe someone who asked to be added again, open the contact and record re-consent with the evidence.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input allowClear placeholder="Search address or number…" value={search} onChange={(e) => setSearch(e.target.value)} className="!w-64" />
        <Select allowClear placeholder="Channel" value={ch} onChange={(v) => { setCh(v); setPage(1); }} className="!w-32" options={[{ value: "EMAIL", label: "Email" }, { value: "WHATSAPP", label: "WhatsApp" }, { value: "SMS", label: "SMS" }]} />
      </div>
      {isError ? (
        <p className="text-sm text-red-600">Could not load the opt-out list. <button className="underline" onClick={() => refetch()}>Try again</button></p>
      ) : (
        <Table size="small" rowKey="id" columns={columns} dataSource={data?.data ?? []} loading={isFetching} scroll={{ x: "max-content" }}
          pagination={{ current: page, pageSize: 20, total: data?.meta?.total ?? 0, showSizeChanger: false, onChange: setPage, hideOnSinglePage: true }}
          locale={{ emptyText: "Nobody has opted out yet." }} />
      )}
    </div>
  );
}
