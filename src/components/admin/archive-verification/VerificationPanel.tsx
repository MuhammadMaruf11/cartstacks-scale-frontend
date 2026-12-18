"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Descriptions, Tag } from "antd";
import { MdRefresh, MdVerified } from "react-icons/md";
import { useRefreshAfterVerification, useStartVerification, useVerificationLatest, useVerificationRun } from "@/hooks/useArchiveVerification";
import {
  CHECK_STATUS_COLOR, CHECK_STATUS_LABEL, CSV_VERIFY_NOTICE, DB_STRUCTURAL_NOTICE, LEGACY_NO_CHECKSUM_NOTICE, RUN_STATUS_COLOR, RUN_STATUS_LABEL, VERIFICATION_STATUS_COLOR,
  VERIFICATION_STATUS_DESCRIPTION, VERIFICATION_STATUS_LABEL, checkCounts, checkLabel, classifyVerifyError, displayStatus, formatDuration, groupChecks, hasChecksum, isRunActive,
  isRunTerminal, resultHeadline, runHeadline, safeDetails, safeText,
} from "@/lib/archiveVerification";
import type { VerificationResult, VerificationRun, VerifyErrorInfo, VerifyKind } from "@/lib/archiveVerification";
import type { IntegrityInfo } from "@/lib/dbBackup";

// PHASE 09CC: shared verification panel (CSV archive + database backup). Shows only what the 09CB API returns: no invented fields, no
// percentage. Everything that decides "verified" goes through displayStatus()/resultPassed() in lib/archiveVerification.
const fmt = (s?: string | null) => (s ? new Date(s).toLocaleString() : "-");

export function VerificationStatusTag({ integrity, result }: { integrity: IntegrityInfo | undefined | null; result?: VerificationResult | null }) {
  const st = displayStatus(integrity, result);
  const label = !integrity || st !== "NOT_VERIFIED" ? VERIFICATION_STATUS_LABEL[st] : hasChecksum(integrity) ? "Checksum generated · not verified" : "No checksum · not verified";
  return <Tag color={VERIFICATION_STATUS_COLOR[st]} title={VERIFICATION_STATUS_DESCRIPTION[st]}>{label}</Tag>;
}

interface PanelProps { kind: VerifyKind; id: string; canVerify: boolean; eligible: boolean; ineligibleReason?: string | null; integrity?: IntegrityInfo | null }

/** Verify button for a table row: disabled (not hidden) when ineligible so the reason is visible; hidden without permission. */
export function VerifyRowButton({ canVerify, eligible, reason, busy, onClick }: { canVerify: boolean; eligible: boolean; reason?: string | null; busy?: boolean; onClick: () => void }) {
  if (!canVerify) return null;
  return <Button size="small" icon={<MdVerified />} disabled={!eligible || busy} loading={busy} title={!eligible ? reason ?? "Not eligible" : "Verify integrity"} onClick={onClick}>Verify</Button>;
}

export default function VerificationPanel({ kind, id, canVerify, eligible, ineligibleReason, integrity: listIntegrity }: PanelProps) {
  const latest = useVerificationLatest(kind, id, canVerify);
  const start = useStartVerification(kind);
  const refreshAll = useRefreshAfterVerification(kind, id);
  const [runId, setRunId] = useState<string | null>(null);
  const [err, setErr] = useState<VerifyErrorInfo | null>(null);
  const submitting = useRef(false);

  // adopt a run that is already active on the server (page refresh / navigation / another admin)
  const serverRunning = latest.data?.running?.runId ?? null;
  useEffect(() => { if (serverRunning && !runId) setRunId(serverRunning); }, [serverRunning, runId]);

  const run = useVerificationRun(kind, runId, canVerify);
  const runData: VerificationRun | null = run.data ?? null;
  const active = isRunActive(runData) || (!!serverRunning && !runData && !run.isError);

  // once the API says the run ended: stop (query stops itself), re-read latest + list exactly once per run
  const settled = useRef<string | null>(null);
  useEffect(() => {
    if (runData && isRunTerminal(runData) && settled.current !== runData.runId) { settled.current = runData.runId; refreshAll(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runData?.runId, runData?.status]);

  const integrity = latest.data?.integrity ?? listIntegrity ?? null;
  const result: VerificationResult | null = (runData && isRunTerminal(runData) ? runData.result : null) ?? latest.data?.result ?? null;
  const status = displayStatus(integrity, result, latest.data?.verification?.changedSinceVerified);
  const checksum = hasChecksum(integrity);

  const begin = async () => {
    if (!canVerify || !eligible || submitting.current || start.isPending || active) return; // no duplicate clicks
    submitting.current = true; setErr(null);
    try { const r = await start.mutateAsync(id); setRunId(r.runId); settled.current = null; }
    catch (e) {
      const info = classifyVerifyError(e); setErr(info);
      if (info.kind === "ACTIVE" && info.runId) setRunId(info.runId);
      if (info.kind === "ACTIVE") void latest.refetch();
    } finally { submitting.current = false; }
  };
  const inspect = () => { if (err?.runId) { setRunId(err.runId); setErr(null); } else { void latest.refetch(); } };
  const refresh = () => { void latest.refetch(); if (runId) void run.refetch(); };

  // 09CD: a past run's "passed" headline is never shown as the CURRENT state: if the backend-derived status is not VERIFIED (file changed since,
  // checksum missing, later failure) the success text is replaced by an honest warning.
  const rawHeadline = runData ? runHeadline(runData) : result ? resultHeadline(result) : null;
  const headline = rawHeadline && rawHeadline.tone === "success" && status !== "VERIFIED"
    ? { tone: "warning" as const, text: "This run passed earlier, but the item is not currently verified: it changed since, or a later result applies. Verify again." }
    : rawHeadline;
  const shown = runData && isRunTerminal(runData) ? runData : null;

  return (
    <div className="space-y-3 text-sm" data-testid="verification-panel">
      <div className="flex flex-wrap items-center gap-2">
        <VerificationStatusTag integrity={integrity} result={result} />
        {runData && <Tag color={RUN_STATUS_COLOR[runData.status]}>Run: {RUN_STATUS_LABEL[runData.status]}</Tag>}
        <span className="text-xs text-gray-600">{VERIFICATION_STATUS_DESCRIPTION[status]}</span>
      </div>

      <Descriptions size="small" bordered column={{ xs: 1, sm: 2, lg: 3 }}>
        <Descriptions.Item label="Checksum">{checksum ? <span className="font-mono break-all">{integrity?.checksum.algorithm}: {integrity?.checksum.value}</span> : "No checksum recorded"}</Descriptions.Item>
        <Descriptions.Item label="Last verified">{fmt(latest.data?.verification?.verifiedAt ?? integrity?.verification.verifiedAt)}</Descriptions.Item>
        <Descriptions.Item label="Duration">{formatDuration(result?.durationMs)}</Descriptions.Item>
        {(latest.data?.verification?.failureCode || (status === "VERIFICATION_FAILED" && result?.failureCode)) && <Descriptions.Item label="Failure code"><span className="font-mono">{latest.data?.verification?.failureCode ?? result?.failureCode}</span></Descriptions.Item>}
      </Descriptions>

      {!checksum && <Alert type="warning" showIcon title={LEGACY_NO_CHECKSUM_NOTICE} />}
      {kind === "DB_BACKUP" ? <Alert type="info" showIcon title="Structural verification only" description={DB_STRUCTURAL_NOTICE} /> : <div className="text-xs text-gray-500">{CSV_VERIFY_NOTICE}</div>}
      {latest.data?.verification?.changedSinceVerified && <Alert type="warning" showIcon title="The file changed after its last verification, so that result no longer applies. Verify again." />}
      {!canVerify && <Alert type="warning" showIcon title={`You do not have permission to verify this item (${kind === "CSV_ARCHIVE" ? "orders.csv_archive" : "system.db_backup"}).`} />}
      {canVerify && !eligible && <Alert type="info" showIcon title={ineligibleReason ?? "This item cannot be verified."} />}

      {err && (
        <Alert type={err.kind === "ACTIVE" ? "info" : "error"} showIcon title={err.message}
          action={err.kind === "ACTIVE" ? <Button size="small" onClick={inspect}>Inspect active run</Button> : undefined} />
      )}
      {latest.isError && <Alert type="error" showIcon title={classifyVerifyError(latest.error).message} action={<Button size="small" onClick={() => latest.refetch()}>Retry</Button>} />}
      {run.isError && <Alert type="warning" showIcon title="The run status could not be refreshed. It may still be running on the server." action={<Button size="small" onClick={() => run.refetch()}>Refresh status</Button>} />}

      {active && <Alert type="info" showIcon title={runData?.status === "QUEUED" ? "Verification is queued." : "Verification is running."} description="The server does not report a percentage. The status refreshes automatically and stops when the run finishes." />}
      {!active && headline && <Alert type={headline.tone} showIcon title={headline.text} description={shown?.status === "COMPLETED" && !shown.result && shown.failureMessage ? safeText(shown.failureMessage) : undefined} />}

      {canVerify && (
        <div className="flex flex-wrap gap-2">
          <Button type="primary" icon={<MdVerified />} disabled={!eligible || active} loading={start.isPending} onClick={begin}>{active ? "Verification in progress…" : "Verify now"}</Button>
          <Button icon={<MdRefresh />} loading={latest.isFetching || run.isFetching} onClick={refresh}>Refresh result</Button>
        </div>
      )}

      {result && <ResultChecks kind={kind} result={result} />}
      {(latest.data?.history?.length ?? 0) > 0 && (
        <div className="text-xs text-gray-500">Recent runs: {latest.data!.history.slice(0, 5).map((h) => `${fmt(h.verifiedAt)} – ${VERIFICATION_STATUS_LABEL[h.outcome]}${h.failureCode ? ` (${h.failureCode})` : ""}`).join(" · ")}</div>
      )}
    </div>
  );
}

function ResultChecks({ kind, result }: { kind: VerifyKind; result: VerificationResult }) {
  const groups = groupChecks(kind, result);
  const c = checkCounts(result);
  const details = safeDetails(result.details);
  return (
    <div className="space-y-2" data-testid="verification-checks">
      <div className="text-xs text-gray-600">Verified at {fmt(result.verifiedAt)} · {c.passed} passed · {c.failed} failed · {c.skipped} skipped</div>
      {groups.map((g) => (
        <div key={g.key} className="rounded border border-gray-200 p-2">
          <div className="mb-1 font-medium">{g.title}</div>
          <ul className="m-0 list-none space-y-1 p-0">
            {g.checks.map((ch, i) => (
              <li key={`${ch.code}${i}`} className="flex flex-wrap items-start gap-2">
                <Tag color={CHECK_STATUS_COLOR[ch.status]} className="!m-0">{CHECK_STATUS_LABEL[ch.status]}</Tag>
                <span><span className="font-medium">{checkLabel(ch.code)}</span> <span className="font-mono text-xs text-gray-500">{ch.code}</span><br /><span className="text-xs text-gray-700">{ch.message}</span></span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {result.failures.length > 0 && (
        <Alert type="error" showIcon title="Failures" description={<ul className="m-0 pl-4">{result.failures.map((f, i) => <li key={`${f.code}${i}`}><span className="font-mono text-xs">{f.code}</span> {safeText(f.message)}</li>)}</ul>} />
      )}
      {details.length > 0 && <div className="text-xs text-gray-600">{details.map((d) => `${d.label}: ${d.value}`).join(" · ")}</div>}
      {result.limitations.length > 0 && <ul className="m-0 list-disc pl-5 text-xs text-gray-500">{result.limitations.map((l) => <li key={l}>{safeText(l)}</li>)}</ul>}
    </div>
  );
}
