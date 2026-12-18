// PHASE 09CB — API/type contract of the archive verification engine (backend only; the UI is Phase 09CC).
// Same shapes for CSV archives (permission orders.csv_archive) and database backups (permission system.db_backup).
import type { IntegrityInfo, VerificationStatus } from "./dbBackup";

export type VerificationRunStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "INTERRUPTED";
export type VerificationOutcome = "VERIFIED" | "VERIFICATION_FAILED" | "NOT_AVAILABLE";
export interface VerificationCheck { code: string; status: "PASSED" | "FAILED" | "SKIPPED"; message: string }
export interface VerificationResult {
  kind: "CSV_ARCHIVE" | "DB_BACKUP"; targetId: string; runId: string; outcome: VerificationOutcome; startedAt: string; verifiedAt: string; durationMs: number;
  failureCode: string | null; failureMessage: string | null; failures: { code: string; message: string }[]; checks: VerificationCheck[];
  details: Record<string, unknown>; limitations: string[];
}
export interface VerificationRun {
  runId: string; kind: "CSV_ARCHIVE" | "DB_BACKUP"; targetId: string; status: VerificationRunStatus; requestedBy: string | null;
  createdAt: string; startedAt: string | null; finishedAt: string | null; outcome: VerificationOutcome | null;
  failureCode: string | null; failureMessage: string | null; interruptedReason: string | null; result: VerificationResult | null;
}
export interface VerificationLatest {
  /** `code` for CSV archives, `id` for database backups */
  code?: string; id?: string;
  verification: { status: VerificationStatus; verifiedAt: string | null; detail: string | null; failureCode: string | null; runId: string | null; changedSinceVerified: boolean };
  integrity: IntegrityInfo; result: VerificationResult | null;
  history: { runId: string; outcome: VerificationOutcome; verifiedAt: string; failureCode: string | null }[];
  running: { runId: string | null } | null;
}
export const csvVerificationPaths = {
  start: (code: string) => `/csv-archive/archives/${encodeURIComponent(code)}/verifications`,
  latest: (code: string) => `/csv-archive/archives/${encodeURIComponent(code)}/verifications/latest`,
  run: (runId: string) => `/csv-archive/verification-runs/${encodeURIComponent(runId)}`,
};
export const dbVerificationPaths = {
  start: (id: string) => `/db-backup/jobs/${encodeURIComponent(id)}/verifications`,
  latest: (id: string) => `/db-backup/jobs/${encodeURIComponent(id)}/verifications/latest`,
  run: (runId: string) => `/db-backup/verification-runs/${encodeURIComponent(runId)}`,
};

// ───────────────────────── PHASE 09CC — pure presentation helpers (no React, no network) ─────────────────────────
// Honesty rules: nothing here invents backend fields or progress. A run is only "passed" when the API says VERIFIED AND every check
// PASSED (none FAILED or SKIPPED) AND a checksum exists. Texts never include paths, stack traces or secrets (see safeText).

export type VerifyKind = "CSV_ARCHIVE" | "DB_BACKUP";
export const VERIFICATION_STATUS_LABEL: Record<VerificationStatus, string> = {
  NOT_VERIFIED: "Not verified", VERIFIED: "Verified", VERIFICATION_FAILED: "Verification failed", NOT_AVAILABLE: "Verification not available",
};
export const VERIFICATION_STATUS_COLOR: Record<VerificationStatus, string> = { NOT_VERIFIED: "default", VERIFIED: "green", VERIFICATION_FAILED: "red", NOT_AVAILABLE: "orange" };
export const VERIFICATION_STATUS_DESCRIPTION: Record<VerificationStatus, string> = {
  NOT_VERIFIED: "No verification has been run for this item yet. Having a checksum is not the same as being verified.",
  VERIFIED: "The latest verification passed every required check. The file still matches the checksum recorded when it was created.",
  VERIFICATION_FAILED: "The latest verification found a problem. Do not rely on this item until the cause is understood.",
  NOT_AVAILABLE: "A verified result is not possible: a required check could not run or had nothing to compare against (for example an older item without a checksum).",
};
export const RUN_STATUS_LABEL: Record<VerificationRunStatus, string> = { QUEUED: "Queued", RUNNING: "Running", COMPLETED: "Completed", INTERRUPTED: "Interrupted" };
export const RUN_STATUS_COLOR: Record<VerificationRunStatus, string> = { QUEUED: "default", RUNNING: "blue", COMPLETED: "default", INTERRUPTED: "orange" };
export const CHECK_STATUS_LABEL: Record<VerificationCheck["status"], string> = { PASSED: "Passed", FAILED: "Failed", SKIPPED: "Skipped" };
export const CHECK_STATUS_COLOR: Record<VerificationCheck["status"], string> = { PASSED: "green", FAILED: "red", SKIPPED: "orange" };

export const isRunActive = (r: Pick<VerificationRun, "status"> | null | undefined): boolean => !!r && (r.status === "QUEUED" || r.status === "RUNNING");
export const isRunTerminal = (r: Pick<VerificationRun, "status"> | null | undefined): boolean => !!r && (r.status === "COMPLETED" || r.status === "INTERRUPTED");

/** Active runs are re-read every 2.5 s; a terminal, missing or failed-to-load run is never polled again. */
export const RUN_POLL_MS = 2500;
export const runPollInterval = (r: Pick<VerificationRun, "status"> | null | undefined, errored = false): number | false => (!errored && isRunActive(r) ? RUN_POLL_MS : false);

/** Defence in depth: the API already redacts, but nothing path-like or stack-like is ever rendered. */
export function safeText(v: unknown, max = 600): string {
  if (typeof v !== "string") return "";
  let t = v.replace(/\r/g, "").split("\n").filter((l) => !/^\s*at\s+\S+.*(\(|:\d+)/.test(l)).join(" ");
  t = t.replace(/(?:[A-Za-z]:\\|\\\\)[^\s"'<>|,;)]+/g, "[path hidden]").replace(/(?<![\w.:])\/(?:[\w.@~-]+\/)+[\w.@~-]*/g, "[path hidden]");
  t = t.replace(/\b(?:postgres(?:ql)?|mysql|mongodb|redis|https?):\/\/[^\s"'<>]+/gi, "[url hidden]");
  t = t.replace(/\b(password|passwd|pwd|secret|token|apikey|api_key|authorization)\b\s*[=:]\s*\S+/gi, "$1=[hidden]");
  t = t.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

/** Eligibility. CSV: an archive whose manifest/ZIP can be located. DB: only a completed, complete backup. */
export function csvVerifyEligibility(a: { code?: string } | null | undefined): { eligible: boolean; reason: string | null } {
  return a?.code ? { eligible: true, reason: null } : { eligible: false, reason: "This archive cannot be identified." };
}
export function dbVerifyEligibility(j: { status?: string; complete?: boolean; downloadable?: boolean } | null | undefined): { eligible: boolean; reason: string | null } {
  if (!j) return { eligible: false, reason: "Backup not found." };
  if (j.status === "QUEUED" || j.status === "RUNNING") return { eligible: false, reason: "The backup has not finished yet." };
  if (j.status !== "COMPLETED") return { eligible: false, reason: "Only a completed backup can be verified." };
  if (j.complete !== true) return { eligible: false, reason: "This backup is not marked complete, so it cannot be verified." };
  return { eligible: true, reason: null };
}

type IntegrityLike = Pick<IntegrityInfo, "checksum" | "verification"> | null | undefined;
export const hasChecksum = (i: IntegrityLike): boolean => i?.checksum?.status === "GENERATED" && !!i.checksum.value;

/**
 * The ONE place that decides whether something may be shown as VERIFIED. Returns the status to display.
 * VERIFIED requires: API status VERIFIED, a generated checksum, no result (or a result) with outcome VERIFIED and every check PASSED.
 */
export function displayStatus(i: IntegrityLike, result?: VerificationResult | null, changedSinceVerified = false): VerificationStatus {
  const s = i?.verification?.status ?? "NOT_VERIFIED";
  if (s !== "VERIFIED") return s;
  if (!hasChecksum(i) || changedSinceVerified || i?.verification?.changedSinceVerified) return "NOT_VERIFIED";
  if (result && !resultPassed(result)) return result.outcome === "VERIFICATION_FAILED" || result.checks.some((c) => c.status === "FAILED") ? "VERIFICATION_FAILED" : "NOT_AVAILABLE";
  return "VERIFIED";
}
export function resultPassed(r: VerificationResult | null | undefined): boolean {
  return !!r && r.outcome === "VERIFIED" && r.failures.length === 0 && r.checks.length > 0 && r.checks.every((c) => c.status === "PASSED");
}
export const checkCounts = (r: Pick<VerificationResult, "checks"> | null | undefined) => ({
  passed: r?.checks.filter((c) => c.status === "PASSED").length ?? 0, failed: r?.checks.filter((c) => c.status === "FAILED").length ?? 0, skipped: r?.checks.filter((c) => c.status === "SKIPPED").length ?? 0,
});

/** What a run says, in words. Never "successful" unless resultPassed. */
export function runHeadline(run: VerificationRun | null | undefined): { text: string; tone: "info" | "success" | "error" | "warning" } {
  if (!run) return { text: "No verification run yet.", tone: "info" };
  if (run.status === "QUEUED") return { text: "Verification is queued and has not started yet.", tone: "info" };
  if (run.status === "RUNNING") return { text: "Verification is running. The server does not report a percentage; this updates when it finishes.", tone: "info" };
  if (run.status === "INTERRUPTED") return { text: `Verification was interrupted and produced no verdict. ${safeText(run.interruptedReason) || "Run it again."}`.trim(), tone: "warning" };
  if (run.result) return resultHeadline(run.result);
  return { text: `Verification ended without a result${run.failureCode ? ` (${run.failureCode})` : ""}. ${safeText(run.failureMessage)}`.trim(), tone: "error" };
}
export function resultHeadline(r: VerificationResult): { text: string; tone: "success" | "error" | "warning" } {
  if (resultPassed(r)) return { text: "Verification passed: every required check passed.", tone: "success" };
  const c = checkCounts(r);
  if (r.outcome === "VERIFICATION_FAILED" || c.failed > 0 || r.failures.length > 0) return { text: `Verification failed: ${c.failed || r.failures.length} check(s) failed${c.skipped ? `, ${c.skipped} skipped` : ""}.`, tone: "error" };
  return { text: `Not verified: ${c.skipped ? `${c.skipped} required check(s) were skipped` : "a required check could not run"}. A skipped check is never counted as a pass.`, tone: "warning" };
}

/** Plain names for check codes; unknown codes fall back to the code itself. */
export const CHECK_LABEL: Record<string, string> = {
  ARCHIVE_LOCATED: "Archive file found", INTEGRITY_RECORD: "Integrity record", CHECKSUM_RECORD: "Recorded checksum", ARCHIVE_SIZE: "Archive size", ARCHIVE_CHECKSUM: "Archive checksum (SHA-256)",
  ZIP_STRUCTURE: "ZIP structure", ZIP_ENTRIES: "ZIP entries readable (size and CRC-32)", MANIFEST_VALID: "Manifest validation", MANIFEST_CHECKSUM: "Manifest checksum",
  MANIFEST_ENTRIES: "Per-file checksums and sizes", MANIFEST_DIGEST: "Package digest", ARCHIVE_UNCHANGED: "Archive unchanged during verification",
  BACKUP_LOCATED: "Backup file found", RECORD_SIZE: "File size matches backup record", CHECKSUM_SIZE: "File size matches checksum record", CHECKSUM: "Backup checksum (SHA-256)",
  CUSTOM_FORMAT_HEADER: "PostgreSQL custom-format header", PG_RESTORE_LIST: "pg_restore --list structure check", SIDECAR_CONSISTENT: "Backup record and sidecar agree", BACKUP_UNCHANGED: "Backup unchanged during verification",
  MANIFEST_ENTRY_MISSING: "Missing entries", MANIFEST_ENTRY_UNEXPECTED: "Unexpected entries", ENTRY_RENAMED: "Renamed entries", MANIFEST_ENTRY_SIZE_MISMATCH: "Entry size mismatch",
  MANIFEST_ENTRY_CHECKSUM_MISMATCH: "Entry checksum mismatch", MANIFEST_ENTRY_CHECKSUM_MISSING: "Entry checksum missing", MANIFEST_MISSING: "Manifest present", MANIFEST_UNREADABLE: "Manifest readable",
  MANIFEST_INVALID: "Manifest validation", MANIFEST_CHECKSUM_MISMATCH: "Manifest checksum", MANIFEST_DIGEST_MISMATCH: "Package digest", CHECKSUM_MISMATCH: "Checksum", SIZE_MISMATCH: "Size",
  NOT_CUSTOM_FORMAT: "PostgreSQL custom-format header", TOC_EMPTY: "pg_restore --list structure check", PG_RESTORE_MISSING: "pg_restore --list structure check", PG_RESTORE_TIMEOUT: "pg_restore --list structure check",
  PG_RESTORE_OUTPUT_LIMIT: "pg_restore --list structure check", PG_RESTORE_FAILED: "pg_restore --list structure check",
};
export const checkLabel = (code: string): string => CHECK_LABEL[code] ?? code;

export interface CheckGroup { key: string; title: string; checks: { code: string; status: VerificationCheck["status"]; message: string }[] }
const CSV_GROUPS: { key: string; title: string; test: RegExp }[] = [
  { key: "checksum", title: "Archive checksum", test: /^(ARCHIVE_CHECKSUM|CHECKSUM_MISMATCH|CHECKSUM_RECORD|INTEGRITY_RECORD.*|FILE_CHANGED.*|ARCHIVE_UNCHANGED)$/ },
  { key: "size", title: "Archive size", test: /^(ARCHIVE_SIZE|SIZE_MISMATCH|FILE_TOO_LARGE|ARCHIVE_LOCATED|ARCHIVE_NOT_FOUND|ARCHIVE_NOT_A_FILE|ARCHIVE_UNREADABLE)$/ },
  { key: "zip", title: "ZIP structure", test: /^(ZIP_.*)$/ },
  { key: "manifest", title: "Manifest validation", test: /^(MANIFEST_(VALID|MISSING|UNREADABLE|INVALID|CHECKSUM|CHECKSUM_MISMATCH|DIGEST|DIGEST_MISMATCH))$/ },
  { key: "entries", title: "Per-file checksums and sizes · missing / unexpected entries", test: /^(MANIFEST_ENTR.*|ENTRY_RENAMED)$/ },
];
const DB_GROUPS: { key: string; title: string; test: RegExp }[] = [
  { key: "checksum", title: "Checksum result", test: /^(CHECKSUM|CHECKSUM_MISMATCH|CHECKSUM_SIZE|SIDECAR_CONSISTENT|RECORD_INCONSISTENT|FILE_CHANGED.*|BACKUP_UNCHANGED)$/ },
  { key: "size", title: "File-size result", test: /^(RECORD_SIZE|SIZE_MISMATCH|FILE_TOO_LARGE|BACKUP_LOCATED|BACKUP_NOT_FOUND|BACKUP_NOT_COMPLETE|ARCHIVE_NOT_FOUND|ARCHIVE_NOT_A_FILE|ARCHIVE_UNREADABLE)$/ },
  { key: "header", title: "PostgreSQL custom-format header", test: /^(CUSTOM_FORMAT_HEADER|NOT_CUSTOM_FORMAT)$/ },
  { key: "restore-list", title: "pg_restore --list structural validation", test: /^(PG_RESTORE_.*|TOC_EMPTY)$/ },
];
/** Groups the API's checks under the headings the admin expects; anything unrecognised goes under "Other checks" (nothing is dropped). */
export function groupChecks(kind: VerifyKind, result: Pick<VerificationResult, "checks"> | null | undefined): CheckGroup[] {
  const defs = kind === "CSV_ARCHIVE" ? CSV_GROUPS : DB_GROUPS;
  const out: CheckGroup[] = defs.map((d) => ({ key: d.key, title: d.title, checks: [] }));
  const other: CheckGroup = { key: "other", title: "Other checks", checks: [] };
  for (const c of result?.checks ?? []) {
    const i = defs.findIndex((d) => d.test.test(c.code));
    (i >= 0 ? out[i] : other).checks.push({ code: c.code, status: c.status, message: safeText(c.message) });
  }
  return [...out, other].filter((g) => g.checks.length > 0);
}

/** Only these `details` keys are shown, as numbers or short safe text. */
const DETAIL_LABEL: Record<string, string> = { archiveBytes: "Archive bytes", entryCount: "ZIP entries", uncompressedBytes: "Uncompressed bytes", manifestFiles: "Files in manifest", manifestRecords: "Records in manifest", manifestFormatVersion: "Manifest format version", pgRestoreVersion: "pg_restore version", manifestSidecar: "Sidecar manifest" };
export function safeDetails(d: Record<string, unknown> | null | undefined): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  for (const [k, label] of Object.entries(DETAIL_LABEL)) {
    const v = d?.[k];
    if (typeof v === "number" && Number.isFinite(v)) out.push({ label, value: String(v) });
    else if (typeof v === "string" && v) out.push({ label, value: safeText(v, 80) });
  }
  return out;
}

export const formatDuration = (ms: number | null | undefined): string => {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "-";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`;
};

export const DB_STRUCTURAL_NOTICE = "Passing structural verification does NOT prove that this backup can be restored. It shows the file is intact (checksum, size, PostgreSQL custom-format header) and that pg_restore --list can read its table of contents. A restore rehearsal is a separate, later phase.";
export const CSV_VERIFY_NOTICE = "Verification re-reads the archive file and compares it with the checksum and manifest recorded when it was created. It changes nothing and does not touch any order.";
export const LEGACY_NO_CHECKSUM_NOTICE = "This item has no recorded checksum (created before checksums existed, or the checksum could not be stored). It can be examined structurally, but it can never receive a VERIFIED result.";

/** Plain-language outcome of a failed request to start/inspect a verification. */
export interface VerifyErrorInfo { kind: "ACTIVE" | "RATE_LIMIT" | "INVALID" | "FORBIDDEN" | "NOT_FOUND" | "NETWORK" | "OTHER"; message: string; runId: string | null }
export function classifyVerifyError(err: unknown): VerifyErrorInfo {
  const e = err as { response?: { status?: number; data?: Record<string, unknown> }; code?: string; message?: string } | null;
  const status = e?.response?.status;
  const data = e?.response?.data;
  const inner = data && typeof data.message === "object" && data.message ? (data.message as Record<string, unknown>) : null;
  const rawRun = (data?.runId ?? inner?.runId) as unknown;
  const runId = typeof rawRun === "string" && isRunIdShape(rawRun) ? rawRun : null;
  const serverMsg = safeText(typeof data?.message === "string" ? data.message : typeof inner?.message === "string" ? inner.message : "", 300);
  if (status === 409) return { kind: "ACTIVE", runId, message: "A verification run is already active for this item. Inspect it instead of starting another." };
  if (status === 429) return { kind: "RATE_LIMIT", runId: null, message: "Too many verification requests or the server is busy. Wait a minute, then try again." };
  if (status === 422) return { kind: "INVALID", runId: null, message: serverMsg || "This item cannot be verified in its current state." };
  if (status === 401 || status === 403) return { kind: "FORBIDDEN", runId: null, message: "You do not have permission to verify this item." };
  if (status === 404) return { kind: "NOT_FOUND", runId: null, message: "The item or the verification run no longer exists." };
  if (!status) return { kind: "NETWORK", runId: null, message: "Could not reach the server. Check your connection and try again. Nothing was verified." };
  return { kind: "OTHER", runId: null, message: serverMsg || "The verification request failed. Try again; if it repeats, ask your administrator to check the server log." };
}
export const isRunIdShape = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= 80 && /^[A-Za-z0-9_-]+$/.test(s);
