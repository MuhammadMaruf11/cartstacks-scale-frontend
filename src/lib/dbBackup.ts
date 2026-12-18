// PHASE 09B - pure helpers for the Database Backup screen (no React, no network).
// Honesty rules: only queued / running / completed / failed are shown; progress is "bytes written so far", never a percentage
// (pg_dump cannot report one); a backup is never called verified (checksums and verification belong to Phase 09C).

/** PHASE 09CA integrity contract (same shape for CSV archives and database backups). A checksum is NOT a verification. */
export type ChecksumStatus = "GENERATED" | "NOT_AVAILABLE";
export type VerificationStatus = "NOT_VERIFIED" | "VERIFIED" | "VERIFICATION_FAILED" | "NOT_AVAILABLE";
export interface IntegrityInfo {
  contractVersion: number;
  checksum: { status: ChecksumStatus; algorithm: string; value: string | null; bytes: number | null; generatedAt: string | null; generatedBy: string | null; scope: string | null; reason: string | null };
  /** 09CB adds failureCode / runId / changedSinceVerified (absent on 09CA responses) */
  verification: { status: VerificationStatus; verifiedAt: string | null; detail: string | null; failureCode?: string | null; runId?: string | null; changedSinceVerified?: boolean };
  checksums: boolean;
  verified: boolean;
  note: string;
}

/** Badge text for the integrity column. Never says "verified" unless a verification really reported it (09CB). */
export function integrityBadge(i: Pick<IntegrityInfo, "checksum" | "verification"> | undefined | null): { label: string; color: string } {
  if (!i) return { label: "No checksum · not verified", color: "default" };
  if (i.verification.status === "VERIFICATION_FAILED") return { label: "Verification failed", color: "red" };
  if (i.verification.status === "VERIFIED" && i.checksum.status === "GENERATED") return { label: "Verified", color: "green" };
  return i.checksum.status === "GENERATED" ? { label: "Checksum generated · not verified", color: "blue" } : { label: "No checksum · not verified", color: "default" };
}

export type BackupStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";

export interface BackupJob {
  id: string;
  status: BackupStatus;
  backupType: string;
  format: string;
  tool: string;
  database: string | null;
  environment: string | null;
  requestedBy: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  sizeBytes: number | null;
  toolVersion: string | null;
  serverVersion: string | null;
  databaseSizeBytes: number | null;
  complete: boolean;
  warnings: { code: string; message: string }[];
  failureCode: string | null;
  failureMessage: string | null;
  diagnostic: string | null;
  integrity: IntegrityInfo;
  progress: { kind: "bytes-written"; bytesWritten: number | null } | null;
  downloadable: boolean;
}

export interface BackupHealth {
  ready: boolean;
  problems: string[];
  warnings: string[];
  format: string;
  database: string | null;
  tool: { name: string; available: boolean; version: string | null };
  server: { version: string | null; databaseSizeBytes: number | null };
  compatible?: boolean | null;
  storage: { writable: boolean; freeBytes: number | null; persistent: boolean | null };
  limits: { timeoutMinutes: number; compression: number; minFreeMB: number; concurrentJobs: number };
  running: boolean;
}

export interface BackupList { items: BackupJob[]; total: number; unreadable: number; page: number; limit: number; running: boolean }

export const BACKUP_ID_RE = /^DBB-\d{8}-[0-9A-F]{6}$/;
export const isValidBackupId = (id: unknown): id is string => typeof id === "string" && id.length === 19 && BACKUP_ID_RE.test(id);

export function formatBytes(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  if (n < 1024) return `${n} B`;
  const u = ["KB", "MB", "GB", "TB"];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${u[i]}`;
}

export const STATUS_LABEL: Record<BackupStatus, string> = { QUEUED: "Queued", RUNNING: "Running", COMPLETED: "Completed", FAILED: "Failed" };
export const STATUS_COLOR: Record<BackupStatus, string> = { QUEUED: "default", RUNNING: "blue", COMPLETED: "green", FAILED: "red" };

export const isActive = (j: Pick<BackupJob, "status">): boolean => j.status === "QUEUED" || j.status === "RUNNING";
export const hasActiveJob = (items: Pick<BackupJob, "status">[] | undefined): boolean => !!items?.some(isActive);

/** Polling interval: only while something is queued/running. */
export const pollInterval = (items: Pick<BackupJob, "status">[] | undefined): number | false => (hasActiveJob(items) ? 3000 : false);

/** What to show for a job in progress. Never a percentage. */
export function progressText(j: Pick<BackupJob, "status" | "progress">): string {
  if (j.status === "QUEUED") return "Waiting to start.";
  if (j.status !== "RUNNING") return "";
  const b = j.progress?.bytesWritten;
  return b === null || b === undefined
    ? "Running. The backup tool does not report a percentage, so no progress figure is available yet."
    : `Running. ${formatBytes(b)} written so far. The final size and a percentage are not known in advance.`;
}

const GUIDANCE: Record<string, string> = {
  TOOL_MISSING: "The server cannot find pg_dump. In Docker the backend image contains it; for a host-run backend install the PostgreSQL client tools or set DB_BACKUP_PG_DUMP_PATH. Then retry.",
  VERSION_MISMATCH: "pg_dump is older than the database server. Rebuild the backend image with a newer PG_CLIENT_VERSION, then retry.",
  AUTH: "The database rejected the backup login. Ask your administrator to check the backup database user and password, then retry.",
  CONNECT: "The database could not be reached. Check that PostgreSQL is running and reachable from the backend, then retry.",
  SSL: "The database connection was refused for TLS/SSL or access-rule reasons. Ask your administrator to check the connection settings, then retry.",
  DB_MISSING: "The configured database does not exist. Ask your administrator to check the connection settings.",
  PERMISSION: "The backup database user cannot read every object. Ask your administrator to use a role with read access to all tables, then retry.",
  TIMEOUT: "The backup took longer than the allowed time and was stopped. Ask your administrator to raise DB_BACKUP_TIMEOUT_MS, then retry.",
  DISK_FULL: "The backup storage is full or nearly full. Free space on the backup volume, then retry.",
  STORAGE: "The backup could not be stored. Ask your administrator to check the backup storage, then retry.",
  LOCK_TIMEOUT: "PostgreSQL could not take the locks it needs in time. Retry in a quieter moment.",
  EMPTY_OUTPUT: "The backup tool produced no data, so nothing was stored. Retry; if it repeats, ask your administrator to check the server log.",
  INTERRUPTED: "The server stopped while the backup was running. Nothing was stored. Start a new backup.",
  CONFIG: "Backups are not configured correctly on the server. Ask your administrator to check the backup settings.",
};
export const failureGuidance = (code: string | null | undefined): string =>
  (code && GUIDANCE[code]) || "Nothing was stored as a backup. Retry; if it fails again, ask your administrator to check the server log.";

/** The facts the confirmation dialog states before a backup is started. */
export const CONFIRM_POINTS: string[] = [
  "A full copy of the whole database is written to the server's backup storage. Nothing in the database is changed, deleted or restored.",
  "The backup contains ALL data, including customers, orders and account records. Keep the downloaded file private.",
  "It runs in the background and can take a while for a large database. Only one backup can run at a time.",
  "The backup is generated but NOT verified or test-restored. Verification and restore checks come in later phases.",
];

export function startBlockReason(health: Pick<BackupHealth, "ready" | "problems"> | undefined, list: Pick<BackupList, "items"> | undefined): string | null {
  if (hasActiveJob(list?.items)) return "A backup is already queued or running.";
  if (health && !health.ready) return health.problems[0] ?? "Backups are not ready on this server.";
  return null;
}
