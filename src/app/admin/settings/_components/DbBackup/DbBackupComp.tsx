/* eslint-disable react-hooks/exhaustive-deps */
"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Modal,
  Table,
  Tag,
} from "antd";
import toast from "react-hot-toast";
import { MdDownload, MdRefresh } from "react-icons/md";
import { usePermissions } from "@/hooks/usePermissions";
import { apiErrorMessage } from "@/lib/apiError";
import {
  useBackupHealth,
  useBackupList,
  useStartBackup,
} from "@/hooks/useDbBackup";
import VerificationPanel, {
  VerificationStatusTag,
  VerifyRowButton,
} from "@/components/admin/archive-verification/VerificationPanel";
import { dbVerifyEligibility, displayStatus } from "@/lib/archiveVerification";
import { dbBackupService } from "@/services/dbBackupService";
import {
  CONFIRM_POINTS,
  STATUS_COLOR,
  STATUS_LABEL,
  failureGuidance,
  formatBytes,
  hasActiveJob,
  isActive,
  progressText,
  startBlockReason,
} from "@/lib/dbBackup";
import type { BackupJob } from "@/lib/dbBackup";

// PHASE 09B: full PostgreSQL backup. BACKUP ONLY: nothing here restores, deletes or changes data. States are honest: queued / running /
// completed / failed. While running only "bytes written so far" is shown (pg_dump reports no percentage). Never shown as verified.
const fmt = (s?: string | null) => (s ? new Date(s).toLocaleString() : "-");

export default function DbBackupComp() {
  const { hasPermission, isLoading: permLoading } = usePermissions();
  const can = hasPermission("system.db_backup");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [verifyId, setVerifyId] = useState<string | null>(null); // PHASE 09CC: backup whose verification dialog is open
  const health = useBackupHealth(can);
  const list = useBackupList(page, can);
  const start = useStartBackup();
  const active = hasActiveJob(list.data?.items);

  // refresh the readiness panel once a backup ends (free space / state changed)
  useEffect(() => {
    if (!active) void health.refetch();
  }, [active]);

  if (permLoading)
    return <div className="p-6 text-sm text-gray-500">Loading…</div>;
  if (!can)
    return (
      <div className="p-6">
        <Alert
          type="warning"
          showIcon
          title="You do not have permission to start or download database backups (system.db_backup)."
        />
      </div>
    );

  const block = startBlockReason(health.data, list.data);
  const h = health.data;

  const confirmStart = async () => {
    if (!understood || start.isPending) return;
    try {
      await start.mutateAsync();
      setOpen(false);
      setPage(1);
    } catch {
      setOpen(false);
    }
  };
  const download = async (id: string) => {
    if (downloading) return;
    setDownloading(id);
    const r = await dbBackupService.download(id);
    setDownloading(null);
    if (!r.ok) toast.error(r.message);
  };

  const columns = [
    {
      title: "Backup",
      dataIndex: "id",
      render: (v: string) => <span className="font-mono text-xs">{v}</span>,
    },
    {
      title: "Status",
      width: 120,
      render: (_: any, r: BackupJob) => (
        <Tag color={STATUS_COLOR[r.status]}>{STATUS_LABEL[r.status]}</Tag>
      ),
    },
    { title: "Requested", dataIndex: "createdAt", width: 170, render: fmt },
    {
      title: "Finished",
      width: 170,
      render: (_: any, r: BackupJob) => fmt(r.completedAt ?? r.failedAt),
    },
    {
      title: "Size",
      width: 110,
      render: (_: any, r: BackupJob) =>
        r.status === "RUNNING"
          ? r.progress?.bytesWritten != null
            ? `${formatBytes(r.progress.bytesWritten)} so far`
            : "-"
          : formatBytes(r.sizeBytes),
    },
    {
      title: "Integrity",
      width: 210,
      render: (_: any, r: BackupJob) => (
        <VerificationStatusTag integrity={r.integrity} />
      ),
    },
    {
      title: "",
      width: 240,
      fixed: "right" as const,
      render: (_: any, r: BackupJob) => (
        <div className="flex items-center gap-1">
          <VerifyRowButton
            canVerify={can}
            eligible={dbVerifyEligibility(r).eligible}
            reason={dbVerifyEligibility(r).reason}
            onClick={() => setVerifyId(r.id)}
          />
          {r.downloadable ? (
            <Button
              size="small"
              type="primary"
              icon={<MdDownload />}
              loading={downloading === r.id}
              disabled={!!downloading}
              onClick={() => download(r.id)}
            >
              Download
            </Button>
          ) : isActive(r) ? (
            <span className="text-xs text-gray-500">In progress…</span>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Alert
        type="info"
        showIcon
        title="Backup only"
        description="This creates a full copy of the database on the server. It never restores, resets or changes the live database, and it does not delete earlier backups. Use Verify to check a finished backup; verification is structural and is not a restore test."
      />

      <Card
        title="Readiness"
        extra={
          <Button
            size="small"
            icon={<MdRefresh />}
            loading={health.isFetching}
            onClick={() => health.refetch()}
          >
            Re-check
          </Button>
        }
      >
        {health.isError && (
          <Alert
            type="warning"
            showIcon
            title="The readiness check could not be loaded."
            description={apiErrorMessage(health.error, "Check your backup permission and the backend backup service.")}
          />
        )}
        {h && (
          <div className="space-y-2">
            {h.problems.map((p) => (
              <Alert key={p} type="error" showIcon title={p} />
            ))}
            {h.warnings.map((w) => (
              <Alert key={w} type="warning" showIcon title={w} />
            ))}
            <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 3 }}>
              <Descriptions.Item label="Database">
                {h.database ?? "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Backup tool">
                {h.tool.available
                  ? `pg_dump ${h.tool.version}`
                  : "not available"}
              </Descriptions.Item>
              <Descriptions.Item label="Server">
                {h.server.version
                  ? `PostgreSQL ${h.server.version}`
                  : "unknown"}
              </Descriptions.Item>
              <Descriptions.Item label="Database size">
                {formatBytes(h.server.databaseSizeBytes)}
              </Descriptions.Item>
              <Descriptions.Item label="Free space">
                {formatBytes(h.storage.freeBytes)}
              </Descriptions.Item>
              <Descriptions.Item label="Storage persistent">
                {h.storage.persistent === null
                  ? "unknown"
                  : h.storage.persistent
                    ? "yes"
                    : "not confirmed"}
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Card>

      <Card
        title="Database backups"
        extra={
          <div className="flex gap-2">
            <Button
              icon={<MdRefresh />}
              loading={list.isFetching}
              onClick={() => list.refetch()}
            >
              Refresh
            </Button>
            <Button
              type="primary"
              disabled={!!block || start.isPending}
              title={block ?? undefined}
              onClick={() => {
                setUnderstood(false);
                setOpen(true);
              }}
            >
              Start database backup…
            </Button>
          </div>
        }
      >
        {block && (
          <Alert
            className="mb-3"
            type={active ? "info" : "warning"}
            showIcon
            title={block}
          />
        )}
        {list.isError && (
          <Alert
            className="mb-3"
            type="error"
            showIcon
            title="The backup history could not be loaded."
            description={apiErrorMessage(list.error, "Check your backup permission and the backend backup service.")}
          />
        )}
        {(list.data?.unreadable ?? 0) > 0 && (
          <Alert
            className="mb-3"
            type="warning"
            showIcon
            title={`${list.data?.unreadable} backup record(s) could not be read and are not shown.`}
          />
        )}
        <Table<BackupJob>
          size="small"
          rowKey="id"
          loading={list.isLoading}
          dataSource={list.data?.items ?? []}
          columns={columns as any}
          scroll={{ x: 1000 }}
          expandable={{ expandedRowRender: (r) => <JobDetail job={r} /> }}
          pagination={{
            current: page,
            pageSize: 10,
            total: list.data?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
            hideOnSinglePage: true,
          }}
          locale={{ emptyText: "No database backups yet." }}
        />
      </Card>

      <Modal
        open={!!verifyId}
        title={`Verify backup ${verifyId ?? ""}`}
        footer={null}
        width={820}
        destroyOnHidden
        onCancel={() => setVerifyId(null)}
      >
        {verifyId &&
          (() => {
            const j = list.data?.items.find((x) => x.id === verifyId);
            const el = dbVerifyEligibility(j);
            return (
              <VerificationPanel
                kind="DB_BACKUP"
                id={verifyId}
                canVerify={can}
                eligible={el.eligible}
                ineligibleReason={el.reason}
                integrity={j?.integrity}
              />
            );
          })()}
      </Modal>

      <Modal
        open={open}
        title="Start a full database backup?"
        okText="Start backup"
        cancelText="Cancel"
        mask={{ closable: false }}
        destroyOnHidden
        okButtonProps={{ disabled: !understood, loading: start.isPending }}
        cancelButtonProps={{ disabled: start.isPending }}
        onCancel={() => {
          if (!start.isPending) setOpen(false);
        }}
        onOk={confirmStart}
      >
        <div className="space-y-3 text-sm">
          <ul className="m-0 list-disc pl-5 text-gray-700">
            {CONFIRM_POINTS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <Checkbox
            checked={understood}
            disabled={start.isPending}
            onChange={(e) => setUnderstood(e.target.checked)}
          >
            I understand: this only creates a copy and changes nothing.
          </Checkbox>
        </div>
      </Modal>
    </div>
  );
}

function JobDetail({ job: j }: { job: BackupJob }) {
  return (
    <div className="space-y-2 text-xs">
      {isActive(j) && <Alert type="info" showIcon title={progressText(j)} />}
      {j.status === "FAILED" && (
        <Alert
          type="error"
          showIcon
          title={j.failureMessage ?? "The backup failed. Nothing was stored."}
          description={
            <div className="space-y-1">
              <div>{failureGuidance(j.failureCode)}</div>
              {j.diagnostic && (
                <div className="font-mono break-all text-gray-500">
                  Tool message (redacted): {j.diagnostic}
                </div>
              )}
            </div>
          }
        />
      )}
      {j.status === "COMPLETED" && (
        <Alert
          type="success"
          showIcon
          title={
            displayStatus(j.integrity) === "VERIFIED"
              ? "Backup file stored and structurally verified. This does not prove it can be restored; no restore test has been run."
              : "Backup file stored. A checksum was recorded, but the backup has not been verified or test-restored."
          }
        />
      )}
      {j.warnings.map((w) => (
        <div key={w.code} className="text-orange-600">
          Warning: {w.message}
        </div>
      ))}
      <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 3 }} bordered>
        <Descriptions.Item label="Type / format">
          {j.backupType} / {j.format}
        </Descriptions.Item>
        <Descriptions.Item label="Tool">
          {j.tool} {j.toolVersion ?? ""}
        </Descriptions.Item>
        <Descriptions.Item label="Server">
          {j.serverVersion ? `PostgreSQL ${j.serverVersion}` : "unknown"}
        </Descriptions.Item>
        <Descriptions.Item label="Database">
          {j.database ?? "-"}
        </Descriptions.Item>
        <Descriptions.Item label="Environment">
          {j.environment ?? "-"}
        </Descriptions.Item>
        <Descriptions.Item label="Complete">
          {j.complete ? "Yes" : "No"}
        </Descriptions.Item>
        <Descriptions.Item label="Requested">
          {fmt(j.createdAt)}
        </Descriptions.Item>
        <Descriptions.Item label="Started">
          {fmt(j.startedAt)}
        </Descriptions.Item>
        <Descriptions.Item label="Finished">
          {fmt(j.completedAt ?? j.failedAt)}
        </Descriptions.Item>
        <Descriptions.Item label="File size">
          {formatBytes(j.sizeBytes)}
        </Descriptions.Item>
        <Descriptions.Item label="Database size at start">
          {formatBytes(j.databaseSizeBytes)}
        </Descriptions.Item>
        <Descriptions.Item label="Checksum">
          {j.integrity.checksum.status === "GENERATED" ? (
            <span className="font-mono break-all">
              {j.integrity.checksum.algorithm}: {j.integrity.checksum.value}
            </span>
          ) : (
            `Not available${j.integrity.checksum.reason ? ` (${j.integrity.checksum.reason})` : ""}`
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Integrity">
          {j.integrity.note}
        </Descriptions.Item>
      </Descriptions>
    </div>
  );
}
