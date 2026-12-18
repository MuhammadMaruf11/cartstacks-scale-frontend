/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import toast from "react-hot-toast";
import { MdRefresh } from "react-icons/md";
import { usePermissions } from "@/hooks/usePermissions";
import { dbBackupService } from "@/services/dbBackupService";
import { dbRestoreRehearsalService as api } from "@/services/dbRestoreRehearsalService";
import { apiErrorMessage } from "@/lib/apiError";
import type { BackupJob } from "@/lib/dbBackup";

const { Text, Paragraph } = Typography;
const RUN_KEY = ["db-restore-rehearsals"] as const;
const BACKUP_ID = /^DBB-\d{8}-[0-9A-F]{6}$/;
const fmt = (v?: string | null) =>
  v && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleString() : "—";
const statusColor = (s?: string | null) =>
  (
    ({
      PASSED: "green",
      FAILED: "red",
      INCONCLUSIVE: "orange",
      NOT_AVAILABLE: "default",
      MISSING: "default",
      RECOVERY_READY: "green",
      RECOVERY_NOT_READY: "red",
      RECOVERY_INCONCLUSIVE: "orange",
      RUNNING: "blue",
      QUEUED: "blue",
      CLEANUP_PENDING: "orange",
      INTERRUPTED: "orange",
      CLEANED: "default",
      COMPLETED: "blue",
    }) as Record<string, string>
  )[s ?? ""] ?? "default";
const label = (s?: string | null) => s || "NOT RUN";
const isActive = (r: any) => r?.status === "QUEUED" || r?.status === "RUNNING";
const asList = (value: any) => (Array.isArray(value?.items) ? value.items : []);

type PendingAction =
  | { kind: "start" }
  | { kind: "validate"; stage: "structural" | "data" | "compat" }
  | { kind: "cleanup" };

export default function RestoreRehearsalComp() {
  const { hasPermission, isLoading: permissionLoading } = usePermissions();
  const canRestore = hasPermission("system.db_restore_rehearsal");
  const canListBackups = hasPermission("system.db_backup");
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [backupId, setBackupId] = useState("");
  const [retain, setRetain] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );

  const health = useQuery({
    queryKey: [...RUN_KEY, "health"],
    queryFn: api.health,
    enabled: canRestore,
    retry: false,
    staleTime: 20_000,
  });
  const runs = useQuery({
    queryKey: [...RUN_KEY, "list", page],
    queryFn: api.list,
    enabled: canRestore,
    retry: false,
    refetchInterval: (q) => (q.state.data?.running ? 2500 : false),
  });
  const backups = useQuery({
    queryKey: ["db-backup", "list", "restore-picker"],
    queryFn: () => dbBackupService.list({ page: 1, limit: 100 }),
    enabled: canRestore && canListBackups,
    retry: false,
  });
  const activeRuns = useMemo(() => asList(runs.data), [runs.data]);
  const availableBackups = useMemo(
    () =>
      asList(backups.data).filter(
        (b: BackupJob) =>
          b.status === "COMPLETED" &&
          b.complete &&
          b.integrity?.checksum?.status === "GENERATED",
      ),
    [backups.data],
  );

  useEffect(() => {
    if (!selectedRunId && activeRuns.length)
      setSelectedRunId(activeRuns[0].runId);
    if (
      selectedRunId &&
      !activeRuns.some((r: any) => r.runId === selectedRunId) &&
      activeRuns.length
    )
      setSelectedRunId(activeRuns[0].runId);
  }, [activeRuns, selectedRunId]);

  const selected = useQuery({
    queryKey: [...RUN_KEY, "detail", selectedRunId],
    queryFn: () => api.run(selectedRunId!),
    enabled: canRestore && !!selectedRunId,
    retry: false,
    refetchInterval: (q) => (isActive(q.state.data) ? 2000 : false),
  });
  const report = useQuery({
    queryKey: [...RUN_KEY, "readiness", selectedRunId],
    queryFn: () => api.readiness(selectedRunId!),
    enabled: canRestore && !!selectedRunId,
    retry: false,
  });
  const structural = useQuery({
    queryKey: [...RUN_KEY, "structural", selectedRunId],
    queryFn: () => api.validation(selectedRunId!),
    enabled:
      canRestore &&
      !!selectedRunId &&
      !!selected.data?.structuralValidation?.latestValidationId,
    retry: false,
  });
  const data = useQuery({
    queryKey: [...RUN_KEY, "data", selectedRunId],
    queryFn: () => api.dataValidation(selectedRunId!),
    enabled:
      canRestore &&
      !!selectedRunId &&
      !!selected.data?.dataValidation?.latestDataValidationId,
    retry: false,
  });
  const compat = useQuery({
    queryKey: [...RUN_KEY, "compat", selectedRunId],
    queryFn: () => api.compatibility(selectedRunId!),
    enabled:
      canRestore &&
      !!selectedRunId &&
      !!selected.data?.applicationCompatibility?.latestCompatId,
    retry: false,
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: RUN_KEY }),
      qc.invalidateQueries({ queryKey: ["db-backup", "list"] }),
      qc.invalidateQueries({ queryKey: [...RUN_KEY, "detail", selectedRunId] }),
      qc.invalidateQueries({
        queryKey: [...RUN_KEY, "readiness", selectedRunId],
      }),
    ]);
  };
  const action = useMutation({
    mutationFn: async (a: PendingAction) => {
      if (a.kind === "start") return api.start(backupId.trim(), retain);
      if (a.kind === "cleanup") return api.cleanup(selectedRunId!);
      return api.validate(selectedRunId!, a.stage);
    },
    onSuccess: async (result, a) => {
      if (a.kind === "start" && result?.runId) setSelectedRunId(result.runId);
      toast.success(
        a.kind === "start"
          ? "Restore rehearsal queued. The destination is a 09DA scratch database."
          : a.kind === "cleanup"
            ? "Cleanup request completed."
            : "Validation attempt recorded.",
      );
      setPendingAction(null);
      setUnderstood(false);
      await refresh();
    },
    onError: async (err) => {
      toast.error(
        apiErrorMessage(
          err,
          "The requested restore operation did not complete.",
        ),
      );
      await refresh();
    },
  });

  if (permissionLoading)
    return (
      <div className="p-6 text-sm text-gray-500">Loading permissions…</div>
    );
  if (!canRestore)
    return (
      <div className="p-6">
        <Alert
          type="warning"
          showIcon
          title="This page requires the system.db_restore_rehearsal permission and an admin account. Super Admins receive the permission automatically."
        />
      </div>
    );

  const run: any = selected.data;
  const ready: any = report.data;
  const validationStatuses = [
    [
      "09DBB schema, roles, ownership and ACL",
      run?.structuralValidation?.status,
    ],
    ["09DBC data integrity and Prisma history", run?.dataValidation?.status],
    ["09DBD application compatibility", run?.applicationCompatibility?.status],
  ] as Array<[string, string | undefined]>;
  const canManualValidate =
    run?.status === "COMPLETED" && run?.scratch?.state === "PRESENT";
  const canCleanup =
    !!run?.scratch?.name && run?.scratch?.state === "PRESENT" && !isActive(run);
  const columns: ColumnsType<any> = [
    {
      title: "Run",
      dataIndex: "runId",
      render: (v: string) => <span className="font-mono text-xs">{v}</span>,
    },
    {
      title: "Restore",
      dataIndex: "status",
      render: (v: string, row: any) => (
        <Tag color={statusColor(v)}>
          {v === "COMPLETED" ? "COMPLETED · execution only" : v}
        </Tag>
      ),
    },
    {
      title: "Recovery readiness",
      render: (_: unknown, row: any) => (
        <Tag color={statusColor(row.recoveryReadiness?.classification)}>
          {row.recoveryReadiness?.classification ?? "NOT DETERMINED"}
        </Tag>
      ),
    },
    { title: "Created", dataIndex: "createdAt", render: fmt },
    {
      title: "Cleanup",
      render: (_: unknown, row: any) =>
        row.scratch?.state === "DROPPED"
          ? "Removed"
          : row.scratch?.state === "PRESENT"
            ? "Scratch retained"
            : row.status === "CLEANUP_PENDING"
              ? "Pending"
              : "—",
    },
    {
      title: "",
      render: (_: unknown, row: any) => (
        <Button
          size="small"
          type={selectedRunId === row.runId ? "primary" : "default"}
          onClick={() => setSelectedRunId(row.runId)}
        >
          Details
        </Button>
      ),
    },
  ];

  const confirmAction = () => {
    if (!pendingAction || !understood || action.isPending) return;
    action.mutate(pendingAction);
  };

  return (
    <div className="space-y-4">
      <Alert
        type="warning"
        showIcon
        title="Restore rehearsal only"
        description="A restore runs only through the 09DA disposable-server harness and a fresh harness-owned scratch database. Never enter a database URL or target. COMPLETED means pg_restore exited normally; it does not mean the backup is recovery-ready."
      />

      <Card
        title="Disposable environment status"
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
            type="error"
            showIcon
            title="The restore environment status could not be loaded."
            description={apiErrorMessage(
              health.error,
              "Check the backend restore configuration.",
            )}
          />
        )}
        {health.data &&
          (health.data.configured ? (
            <Alert
              type="info"
              showIcon
              title="09DA configuration is present. The server is proved disposable again when a restore starts; no connection was opened by this status check."
              description="Tool availability and the server-side marker are verified by the restore runner before creating a scratch database."
            />
          ) : (
            <Alert
              type="error"
              showIcon
              title="09DA disposable restore settings are not configured."
              description={
                health.data.message ??
                "No restore can start until the explicit disposable marker, dedicated admin URL and target allowlist are configured."
              }
            />
          ))}
      </Card>

      <Card title="Start a restore rehearsal">
        <div className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_auto]">
          {canListBackups ? (
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={
                backups.isLoading
                  ? "Loading backups…"
                  : "Select a completed, checksummed database backup"
              }
              value={backupId || undefined}
              onChange={setBackupId}
              loading={backups.isLoading}
              options={availableBackups.map((b: BackupJob) => ({
                value: b.id,
                label: `${b.id} · ${b.database ?? "database"} · ${b.integrity.verification.status === "VERIFIED" ? "verified" : "verification will run before restore"}`,
              }))}
            />
          ) : (
            <Input
              value={backupId}
              onChange={(e) => setBackupId(e.target.value.trim().toUpperCase())}
              placeholder="DBB-YYYYMMDD-XXXXXX"
              maxLength={19}
            />
          )}
          <Button
            type="primary"
            disabled={
              !BACKUP_ID.test(backupId.trim()) ||
              !health.data?.configured ||
              action.isPending
            }
            onClick={() => {
              setUnderstood(false);
              setPendingAction({ kind: "start" });
            }}
          >
            Review and start
          </Button>
        </div>
        {backups.isError && (
          <Alert
            className="mt-3"
            type="warning"
            showIcon
            title="Backup listing is unavailable. You may enter a known backup ID if you have system.db_restore_rehearsal."
            description={apiErrorMessage(
              backups.error,
              "The backup list could not be loaded.",
            )}
          />
        )}
        {backups.data && availableBackups.length === 0 && canListBackups && (
          <Alert
            className="mt-3"
            type="info"
            showIcon
            title="No completed checksummed backups are available."
          />
        )}
        <Paragraph className="mt-3 mb-0 text-xs text-gray-500">
          The runner re-checks the checksum, archive contents and PostgreSQL
          version before creating the scratch database. The 09DBB, 09DBC and
          09DBD checks run automatically while that scratch database exists.
          Enable retention only when an operator needs to inspect it or request
          another validation; retained scratch databases must be explicitly
          cleaned up.
        </Paragraph>
      </Card>

      <Card
        title="Restore runs"
        extra={
          <Space>
            <Text type="secondary">{runs.data?.total ?? 0} total</Text>
            <Button
              size="small"
              icon={<MdRefresh />}
              loading={runs.isFetching}
              onClick={() => runs.refetch()}
            >
              Refresh
            </Button>
          </Space>
        }
      >
        {runs.isError && (
          <Alert
            type="error"
            showIcon
            title="Restore runs could not be loaded."
            description={apiErrorMessage(
              runs.error,
              "The restore history request failed.",
            )}
          />
        )}
        <Table
          rowKey="runId"
          size="small"
          columns={columns}
          dataSource={activeRuns}
          loading={runs.isLoading}
          pagination={{
            current: page,
            pageSize: 20,
            total: runs.data?.total ?? 0,
            onChange: setPage,
          }}
          scroll={{ x: 850 }}
        />
      </Card>

      {selectedRunId && (
        <Card
          title={`Run details · ${selectedRunId}`}
          extra={
            <Button
              size="small"
              icon={<MdRefresh />}
              loading={selected.isFetching || report.isFetching}
              onClick={() => {
                void selected.refetch();
                void report.refetch();
              }}
            >
              Refresh
            </Button>
          }
        >
          {selected.isError && (
            <Alert
              type="error"
              showIcon
              title="Run details could not be loaded."
              description={apiErrorMessage(
                selected.error,
                "Select another run or refresh the page.",
              )}
            />
          )}
          {run && (
            <div className="space-y-4">
              <Descriptions
                bordered
                size="small"
                column={{ xs: 1, sm: 2, lg: 3 }}
              >
                <Descriptions.Item label="Execution">
                  <Tag color={statusColor(run.status)}>
                    {run.status === "COMPLETED"
                      ? "COMPLETED · pg_restore exited 0"
                      : run.status}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Recovery readiness">
                  <Tag
                    color={statusColor(
                      ready?.classification ??
                        run.recoveryReadiness?.classification,
                    )}
                  >
                    {ready?.classification ??
                      run.recoveryReadiness?.classification ??
                      "INCONCLUSIVE"}
                  </Tag>{" "}
                  {ready?.recoveryReady
                    ? "All essential checks passed"
                    : "Not proven ready"}
                </Descriptions.Item>
                <Descriptions.Item label="Backup ID">
                  <span className="font-mono">{run.backupId}</span>
                </Descriptions.Item>
                <Descriptions.Item label="Scratch state">
                  {run.scratch?.state ?? "—"}
                  {run.scratch?.name ? ` · ${run.scratch.name}` : ""}
                </Descriptions.Item>
                <Descriptions.Item label="Stage">
                  {run.stage ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Execution outcome">
                  {run.executionOutcome ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Failure">
                  {run.failureCode ?? "None recorded"}
                  {run.failureMessage ? ` · ${run.failureMessage}` : ""}
                </Descriptions.Item>
                <Descriptions.Item label="Cleanup">
                  {run.cleanup?.cleanedAt
                    ? `Cleaned ${fmt(run.cleanup.cleanedAt)}`
                    : run.scratch?.state === "PRESENT"
                      ? "Scratch database still exists"
                      : "No cleanup pending"}
                </Descriptions.Item>
                <Descriptions.Item label="Cleanup outcome">
                  {run.cleanup?.lastErrorCode
                    ? `${run.cleanup.lastErrorCode}: ${run.cleanup.lastErrorMessage ?? "cleanup did not complete"}`
                    : run.scratch?.state === "DROPPED"
                      ? "Dropped by the 09DA harness"
                      : "No cleanup error recorded"}
                </Descriptions.Item>
              </Descriptions>

              {isActive(run) && (
                <Alert
                  type="info"
                  showIcon
                  title={`Restore is ${run.status.toLowerCase()} at stage ${run.stage}. The page refreshes while it is active.`}
                />
              )}
              {run.status === "COMPLETED" && (
                <Alert
                  type="info"
                  showIcon
                  title="Restore execution completed; validation is reported separately."
                  description="This preserves the existing COMPLETED meaning. Check each validation section and the derived recovery-readiness report below."
                />
              )}
              {run.status === "FAILED" ||
              run.status === "INTERRUPTED" ||
              run.status === "CLEANUP_PENDING" ? (
                <Alert
                  type="error"
                  showIcon
                  title={
                    run.failureMessage ??
                    run.cleanup?.lastErrorMessage ??
                    "The run did not complete cleanly."
                  }
                  description={
                    run.failureCode ??
                    run.cleanup?.lastErrorCode ??
                    run.interruptedReason ??
                    "Review the execution and cleanup facts before retrying."
                  }
                />
              ) : null}

              <div className="grid gap-2 md:grid-cols-3">
                {validationStatuses.map(([name, status]) => (
                  <div className="rounded border p-3" key={name}>
                    <div className="text-sm">{name}</div>
                    <Tag className="mt-2" color={statusColor(status)}>
                      {label(status)}
                    </Tag>
                  </div>
                ))}
              </div>
              {ready && (
                <div className="space-y-2">
                  <Text strong>Essential recovery checks</Text>
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={{ pageSize: 8, hideOnSinglePage: true }}
                    dataSource={ready.essentialChecks ?? []}
                    columns={[
                      { title: "Check", dataIndex: "id" },
                      {
                        title: "Status",
                        dataIndex: "status",
                        render: (v: string) => (
                          <Tag color={statusColor(v)}>{v}</Tag>
                        ),
                      },
                      { title: "Evidence / limitation", dataIndex: "reason" },
                    ]}
                  />
                  {(ready.limitations ?? []).map((item: string, i: number) => (
                    <Alert
                      key={`${i}-${item}`}
                      type="warning"
                      showIcon
                      title={item}
                    />
                  ))}
                </div>
              )}
              {report.isError && (
                <Alert
                  type="warning"
                  showIcon
                  title="The derived recovery report is unavailable; readiness is not proven."
                  description={apiErrorMessage(
                    report.error,
                    "Could not load the readiness report.",
                  )}
                />
              )}

              <Card size="small" title="Validation evidence">
                <div className="grid gap-4 lg:grid-cols-3">
                  <SectionEvidence
                    title="09DBB · structure / roles / ownership / ACL"
                    record={structural.data}
                    summary={run.structuralValidation}
                  />
                  <SectionEvidence
                    title="09DBC · row counts / integrity / Prisma"
                    record={data.data}
                    summary={run.dataValidation}
                  />
                  <SectionEvidence
                    title="09DBD · app compatibility"
                    record={compat.data}
                    summary={run.applicationCompatibility}
                  />
                </div>
              </Card>

              <Space wrap>
                <Button
                  disabled={!canManualValidate || action.isPending}
                  onClick={() => {
                    setUnderstood(false);
                    setPendingAction({ kind: "validate", stage: "structural" });
                  }}
                >
                  Re-run 09DBB
                </Button>
                <Button
                  disabled={
                    !canManualValidate ||
                    !run.structuralValidation?.latestValidationId ||
                    action.isPending
                  }
                  onClick={() => {
                    setUnderstood(false);
                    setPendingAction({ kind: "validate", stage: "data" });
                  }}
                >
                  Re-run 09DBC
                </Button>
                <Button
                  disabled={
                    !canManualValidate ||
                    !run.dataValidation?.latestDataValidationId ||
                    action.isPending
                  }
                  onClick={() => {
                    setUnderstood(false);
                    setPendingAction({ kind: "validate", stage: "compat" });
                  }}
                >
                  Re-run 09DBD
                </Button>
                <Button
                  danger
                  disabled={!canCleanup || action.isPending}
                  onClick={() => {
                    setUnderstood(false);
                    setPendingAction({ kind: "cleanup" });
                  }}
                >
                  Clean up retained scratch database
                </Button>
              </Space>
              {!canManualValidate && run.scratch?.state === "PRESENT" && (
                <Text type="secondary">
                  A retained database can only be revalidated while this backend
                  process still owns its 09DA harness handle. After a backend
                  restart, revalidation is refused; cleanup is still
                  ownership-checked.
                </Text>
              )}
            </div>
          )}
        </Card>
      )}

      <Modal
        open={!!pendingAction}
        title={
          pendingAction?.kind === "start"
            ? "Confirm disposable restore rehearsal"
            : pendingAction?.kind === "cleanup"
              ? "Confirm scratch database cleanup"
              : "Confirm read-only validation"
        }
        okText={
          pendingAction?.kind === "cleanup"
            ? "Remove scratch database"
            : pendingAction?.kind === "start"
              ? "Start restore"
              : "Run validation"
        }
        cancelText="Cancel"
        mask={{ closable: false }}
        destroyOnHidden
        confirmLoading={action.isPending}
        okButtonProps={{ disabled: !understood || action.isPending }}
        cancelButtonProps={{ disabled: action.isPending }}
        onCancel={() => {
          if (!action.isPending) {
            setPendingAction(null);
            setUnderstood(false);
          }
        }}
        onOk={confirmAction}
      >
        <div className="space-y-3 text-sm">
          {pendingAction?.kind === "start" && (
            <>
              <Alert
                type="warning"
                showIcon
                title="The selected archive contains the complete database."
                description="The 09DA harness creates a fresh scratch database on the explicitly configured disposable server. No destination URL or database name can be supplied. The archive is verified again before restore."
              />
              <div className="font-mono">{backupId}</div>
              <Checkbox
                checked={retain}
                onChange={(e) => setRetain(e.target.checked)}
              >
                Retain the scratch database after the automatic validations. I
                will explicitly clean it up later.
              </Checkbox>
            </>
          )}
          {pendingAction?.kind === "validate" && (
            <Paragraph>
              This stores a new{" "}
              {pendingAction.stage === "structural"
                ? "09DBB"
                : pendingAction.stage === "data"
                  ? "09DBC"
                  : "09DBD"}{" "}
              attempt. The server can only inspect this run’s retained,
              harness-owned scratch database; inconclusive or skipped evidence
              will remain visible and cannot become a pass.
            </Paragraph>
          )}
          {pendingAction?.kind === "cleanup" && (
            <Alert
              type="error"
              showIcon
              title="This drops only the scratch database created by this restore run, after the 09DA harness re-proves ownership."
              description="It cannot name or drop the working ecommerce database or an externally supplied database. Cleanup failure is recorded and must not be treated as success."
            />
          )}
          <Checkbox
            checked={understood}
            onChange={(e) => setUnderstood(e.target.checked)}
          >
            I have reviewed this operation and its target restrictions.
          </Checkbox>
        </div>
      </Modal>
    </div>
  );
}

function SectionEvidence({
  title,
  record,
  summary,
}: {
  title: string;
  record: any;
  summary: any;
}) {
  const sections =
    record?.sections && typeof record.sections === "object"
      ? Object.entries(record.sections)
      : [];
  return (
    <div className="rounded border p-3">
      <div className="mb-2 text-sm font-medium">{title}</div>
      <div className="mb-2">
        <Tag color={statusColor(record?.overall ?? summary?.status)}>
          {record?.overall ?? summary?.status ?? "NOT RUN"}
        </Tag>
        {record?.failureCode && <Text type="danger">{record.failureCode}</Text>}
      </div>
      {sections.length ? (
        <div className="space-y-1">
          {sections.map(([name, section]: [string, any]) => (
            <div className="flex justify-between gap-2 text-xs" key={name}>
              <span>{name}</span>
              <Tag color={statusColor(section?.status)}>
                {section?.status ?? "INCONCLUSIVE"}
              </Tag>
            </div>
          ))}
        </div>
      ) : (
        <Text type="secondary">
          {summary?.note ??
            "No validation record is available. Missing evidence is not a pass."}
        </Text>
      )}
      {record?.database && (
        <div className="mt-2 space-y-1 text-xs text-gray-600">
          <div>
            Read-only: {record.database.readOnlyEnforcement}; reset:{" "}
            {record.database.readOnlyReset}
          </div>
          <div>
            Network: {record.database.networkIsolation}; firewall cleanup:{" "}
            {record.database.networkCleanup}; work directory:{" "}
            {record.database.workDirectoryCleanup}
          </div>
          {record.database.networkEvidence && (
            <div>{record.database.networkEvidence}</div>
          )}
        </div>
      )}
      {record?.skipped?.length > 0 && (
        <Alert
          className="mt-2"
          type="warning"
          showIcon
          title={`${record.skipped.length} data check(s) skipped; they remain inconclusive.`}
        />
      )}
      {record?.limitations?.map((s: string, i: number) => (
        <div className="mt-1 text-xs text-orange-700" key={`${i}-${s}`}>
          {s}
        </div>
      ))}
    </div>
  );
}
