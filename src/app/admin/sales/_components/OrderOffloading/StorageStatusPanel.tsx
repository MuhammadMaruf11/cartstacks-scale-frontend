"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Tag } from "antd";
import { orderOffloadingService } from "@/services/orderOffloadingService";
import { formatBytes, spaceWarnings, storageBanner, type StorageLocationStatus, type StorageStatus } from "@/lib/orderOffloading";

// PHASE 07B — archive storage health + the prominent "only one copy" warning.
function Location({ name, s, optional }: { name: string; s: StorageLocationStatus & { configured?: boolean }; optional?: boolean }) {
  const notConfigured = optional && s.configured === false;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">{name}:</span>
      {notConfigured ? <Tag color="red">Not configured</Tag> : s.writable ? <Tag color="green">Writable</Tag> : <Tag color="red">Not writable</Tag>}
      {!notConfigured && s.writable ? (
        <span>
          {s.freeBytes == null ? "free space unknown" : `${formatBytes(s.freeBytes)} free${s.totalBytes ? ` of ${formatBytes(s.totalBytes)}` : ""}`}
          {s.spaceStatus === "low" ? <Tag color="orange" className="ml-2">Low space</Tag> : s.spaceStatus === "unknown" ? <Tag color="gold" className="ml-2">Not checked</Tag> : null}
        </span>
      ) : null}
      {s.error ? <span className="text-red-600">{s.error}</span> : null}
    </div>
  );
}

export default function StorageStatusPanel() {
  const { data, isError, isLoading } = useQuery({ queryKey: ["offload-overview"], queryFn: () => orderOffloadingService.overview(), refetchInterval: 60_000 });
  if (isLoading) return null;
  const status = (isError ? null : (data?.storageStatus as StorageStatus | undefined)) ?? null;
  const b = storageBanner(status);
  const space = spaceWarnings(status);
  return (
    <div className="px-4 pt-4 sm:px-6" data-testid="offload-storage-status">
      <Alert
        type={b.level === "danger" ? "error" : b.level === "warning" ? "warning" : "success"}
        showIcon
        title={<strong>{b.title}</strong>}
        description={
          <div className="space-y-2">
            <p className="m-0">{b.text}</p>
            {status ? (
              <div className="space-y-1">
                <Location name="Primary archive" s={status.primary} />
                <Location name="Secondary archive" s={status.secondary} optional />
                <div className="text-sm">Copies per package: <strong>{status.copiesPerPackage}</strong></div>
              </div>
            ) : null}
          </div>
        }
      />
      {space.length ? (
        <Alert className="mt-2" type="warning" showIcon title={<strong>Archive disk space</strong>} description={<ul className="m-0 list-disc pl-5">{space.map((t) => <li key={t}>{t}</li>)}</ul>} data-testid="offload-space-warning" />
      ) : null}
    </div>
  );
}
