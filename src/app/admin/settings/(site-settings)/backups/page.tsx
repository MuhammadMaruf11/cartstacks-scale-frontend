/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Button, Table, Tag } from "antd";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import { apiErrorMessage } from "@/lib/apiError";
import { saveBlob, blobErrorBody } from "@/lib/saveBlob";
import AdminPageHeader from "../../../_components/common/AdminPageHeader";

const size = (n?: number | null) => (n == null ? "—" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);

// Read-only history for the existing daily/weekly scheduler. On-demand backups
// and archive verification are handled by the canonical full-backup page.
export default function BackupsPage() {
  const [page, setPage] = useState(1);
  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["backups", page],
    queryFn: async () => {
      const res = await clientApi.get("/v1/backups", { params: { page, limit: 20 } });
      return (Array.isArray(res.data?.data) ? res.data : (res.data?.data ?? res.data)) as { data: any[]; meta: any };
    },
    placeholderData: keepPreviousData,
    retry: false,
    refetchInterval: (q) => (q.state.data?.data?.some((r: any) => r.status === "RUNNING") ? 5000 : false),
  });
  const download = async (r: any) => {
    try {
      const res = await clientApi.get(`/v1/backups/${r.id}/download`, { responseType: "blob" });
      saveBlob(res.data as Blob, r.fileName);
    } catch (e) {
      // responseType "blob" delivers an error body as a Blob: decode it so the server's message is shown.
      const body = await blobErrorBody(e);
      toast.error(apiErrorMessage(body !== undefined ? { response: { data: body } } : e, "Could not download the backup"));
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Scheduled Backup History" description="History of automatic daily and weekly backups. Use the full database backup manager to start and verify an on-demand backup." />
      {isError ? (
        <Alert type="error" showIcon title="Could not load backups" description={apiErrorMessage(error, "Only the Super Admin can view backups.")} />
      ) : (
        <div className="admin-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text-secondary">
              Daily at 03:00 (kept 7) and weekly on Sundays (kept 4). This page is read-only; copy the backup folder off the server for real disaster protection.
            </p>
            <Link href="/admin/settings/database-backup"><Button type="primary">Open full database backup manager</Button></Link>
          </div>
          <Table
            size="small"
            rowKey="id"
            loading={isFetching}
            dataSource={data?.data ?? []}
            scroll={{ x: "max-content" }}
            pagination={{ current: page, pageSize: 20, total: data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
            columns={[
              { title: "When", dataIndex: "startedAt", render: (v: string) => new Date(v).toLocaleString() },
              { title: "Finished", dataIndex: "finishedAt", render: (v?: string | null) => (v ? new Date(v).toLocaleString() : "—") },
              { title: "Type", dataIndex: "kind", render: (v: string) => <Tag>{v}</Tag> },
              {
                title: "Result",
                render: (_: any, r: any) =>
                  r.status === "SUCCESS" ? (r.verified ? <Tag color="green" title="The archive passed structural validation; this does not imply a restore test.">Archive validated</Tag> : <Tag title="Saved, but the archive validation result was not recorded.">Saved</Tag>) : r.status === "RUNNING" ? <Tag color="blue">Running</Tag> : <Tag color="red" title={r.error ?? undefined}>Failed</Tag>,
              },
              { title: "Size", dataIndex: "sizeBytes", render: size },
              {
                title: "SHA-256",
                dataIndex: "sha256",
                render: (v?: string | null) => (v ? <span className="font-mono text-xs" title={v}>{v.slice(0, 12)}…</span> : "—"),
              },
              {
                title: "File",
                render: (_: any, r: any) =>
                  r.deletedAt ? <span className="text-text-muted">Removed by retention</span> : r.status === "SUCCESS" ? <Button size="small" type="primary" onClick={() => download(r)}>Download</Button> : r.status === "FAILED" ? <span className="text-xs text-red-600" title={r.error ?? undefined}>{r.error ? String(r.error).slice(0, 80) : "Failed"}</span> : r.status === "RUNNING" ? <span className="text-xs text-text-muted">In progress…</span> : "—",
              },
            ]}
            locale={{ emptyText: "No scheduled backups are available." }}
          />
        </div>
      )}
    </div>
  );
}
