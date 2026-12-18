// Run with: node --test tests/p09cc/archive-verification-ui.test.mjs
// PHASE 09CC - archive verification Admin UI: pure presentation helpers + source-level wiring checks (React screens are NOT rendered here).
import test from "node:test";
import assert from "node:assert/strict";
import { readSrc, stripComments, norm } from "../_lib/source.mjs";
import {
  CHECK_STATUS_LABEL, RUN_POLL_MS, RUN_STATUS_LABEL, VERIFICATION_STATUS_DESCRIPTION, VERIFICATION_STATUS_LABEL, checkCounts, classifyVerifyError, csvVerifyEligibility,
  dbVerifyEligibility, displayStatus, formatDuration, groupChecks, hasChecksum, isRunActive, isRunTerminal, resultHeadline, resultPassed, runHeadline, runPollInterval, safeDetails,
  safeText, LEGACY_NO_CHECKSUM_NOTICE, DB_STRUCTURAL_NOTICE,
} from "../../src/lib/archiveVerification.ts";

const ck = (status, value = "ab".repeat(32)) => ({ contractVersion: 1, checksum: { status: value ? "GENERATED" : "NOT_AVAILABLE", algorithm: "SHA-256", value, bytes: 1, generatedAt: null, generatedBy: null, scope: null, reason: null }, verification: { status, verifiedAt: null, detail: null }, checksums: !!value, verified: status === "VERIFIED", note: "" });
const P = (code, message = "ok") => ({ code, status: "PASSED", message });
const F = (code, message = "bad") => ({ code, status: "FAILED", message });
const S = (code, message = "skipped") => ({ code, status: "SKIPPED", message });
const res = (outcome, checks, failures = []) => ({ kind: "CSV_ARCHIVE", targetId: "CSVA-20260101-ABCDEF", runId: "r1", outcome, startedAt: "2026-01-01T00:00:00Z", verifiedAt: "2026-01-01T00:00:01Z", durationMs: 1234, failureCode: failures[0]?.code ?? null, failureMessage: null, failures, checks, details: {}, limitations: [] });
const run = (status, extra = {}) => ({ runId: "r1", kind: "CSV_ARCHIVE", targetId: "x", status, requestedBy: null, createdAt: "", startedAt: null, finishedAt: null, outcome: null, failureCode: null, failureMessage: null, interruptedReason: null, result: null, ...extra });
const err = (status, data) => ({ response: { status, data } });

const csv = () => stripComments(readSrc("src/app/admin/sales/_components/CsvArchive/CsvArchiveComp.tsx"));
const db = () => stripComments(readSrc("src/app/admin/settings/_components/DbBackup/DbBackupComp.tsx"));
const panel = () => stripComments(readSrc("src/components/admin/archive-verification/VerificationPanel.tsx"));
const hooks = () => stripComments(readSrc("src/hooks/useArchiveVerification.ts"));

test("all four verification statuses have a label and a description; none says verified except VERIFIED", () => {
  assert.deepEqual(Object.keys(VERIFICATION_STATUS_LABEL).sort(), ["NOT_AVAILABLE", "NOT_VERIFIED", "VERIFICATION_FAILED", "VERIFIED"]);
  for (const k of Object.keys(VERIFICATION_STATUS_LABEL)) assert.ok(VERIFICATION_STATUS_DESCRIPTION[k].length > 20);
  assert.equal(VERIFICATION_STATUS_LABEL.VERIFIED, "Verified");
  assert.ok(!/^verified$/i.test(VERIFICATION_STATUS_LABEL.NOT_VERIFIED) && !/^verified$/i.test(VERIFICATION_STATUS_LABEL.VERIFICATION_FAILED));
  assert.deepEqual(Object.values(RUN_STATUS_LABEL), ["Queued", "Running", "Completed", "Interrupted"]);
  assert.deepEqual(Object.values(CHECK_STATUS_LABEL), ["Passed", "Failed", "Skipped"]);
});

test("VERIFIED is shown only with a checksum and a fully passed result", () => {
  assert.equal(displayStatus(ck("VERIFIED")), "VERIFIED");
  assert.equal(displayStatus(ck("VERIFIED"), res("VERIFIED", [P("A"), P("B")])), "VERIFIED");
  assert.equal(displayStatus(ck("VERIFIED", null)), "NOT_VERIFIED", "no checksum can never be VERIFIED");
  assert.equal(displayStatus(ck("VERIFIED"), res("VERIFIED", [P("A"), F("B")])), "VERIFICATION_FAILED", "a failed check overrides a stored VERIFIED");
  assert.equal(displayStatus(ck("VERIFIED"), res("VERIFIED", [P("A"), S("B")])), "NOT_AVAILABLE", "a skipped check is not a pass");
  assert.equal(displayStatus(ck("VERIFIED"), res("VERIFIED", [])), "NOT_AVAILABLE", "no checks is not a pass");
  assert.equal(displayStatus(ck("VERIFIED"), null, true), "NOT_VERIFIED", "changed since verified");
  assert.equal(displayStatus(ck("NOT_VERIFIED")), "NOT_VERIFIED");
  assert.equal(displayStatus(ck("VERIFICATION_FAILED")), "VERIFICATION_FAILED");
  assert.equal(displayStatus(ck("NOT_AVAILABLE", null)), "NOT_AVAILABLE");
  assert.equal(displayStatus(undefined), "NOT_VERIFIED");
});

test("result headline: success only when every check passed", () => {
  assert.equal(resultPassed(res("VERIFIED", [P("A")])), true);
  assert.equal(resultPassed(res("VERIFIED", [P("A"), S("B")])), false);
  assert.equal(resultPassed(res("VERIFIED", [P("A"), F("B")], [{ code: "B", message: "x" }])), false);
  assert.equal(resultPassed(res("VERIFICATION_FAILED", [P("A")])), false);
  assert.equal(resultHeadline(res("VERIFIED", [P("A")])).tone, "success");
  const skipped = resultHeadline(res("NOT_AVAILABLE", [P("A"), S("B")]));
  assert.equal(skipped.tone, "warning"); assert.match(skipped.text, /skipped/i); assert.ok(!/passed: every|verification passed/i.test(skipped.text));
  const failed = resultHeadline(res("VERIFICATION_FAILED", [F("A"), S("B")], [{ code: "A", message: "m" }]));
  assert.equal(failed.tone, "error"); assert.match(failed.text, /failed/i);
  // a (buggy) VERIFIED outcome that still carries a failed check must not look successful
  assert.notEqual(resultHeadline(res("VERIFIED", [P("A"), F("B")])).tone, "success");
  assert.deepEqual(checkCounts(res("X", [P("A"), F("B"), S("C"), S("D")])), { passed: 1, failed: 1, skipped: 2 });
});

test("run states: queued/running/completed/failed/interrupted are described honestly", () => {
  assert.ok(isRunActive(run("QUEUED")) && isRunActive(run("RUNNING")) && !isRunActive(run("COMPLETED")) && !isRunActive(run("INTERRUPTED")) && !isRunActive(null));
  assert.ok(isRunTerminal(run("COMPLETED")) && isRunTerminal(run("INTERRUPTED")) && !isRunTerminal(run("RUNNING")));
  assert.match(runHeadline(run("QUEUED")).text, /queued/i);
  const r = runHeadline(run("RUNNING")); assert.match(r.text, /running/i); assert.match(r.text, /does not report a percentage/); assert.ok(!/\d\s*%/.test(r.text));
  const i = runHeadline(run("INTERRUPTED", { interruptedReason: "The server was shutting down." })); assert.equal(i.tone, "warning"); assert.match(i.text, /no verdict/i);
  assert.equal(runHeadline(run("COMPLETED", { result: res("VERIFIED", [P("A")]) })).tone, "success");
  assert.equal(runHeadline(run("COMPLETED", { result: res("VERIFICATION_FAILED", [F("A")], [{ code: "A", message: "m" }]) })).tone, "error");
  const noResult = runHeadline(run("COMPLETED", { failureCode: "VERIFICATION_TIMEOUT", failureMessage: "Timed out." })); assert.equal(noResult.tone, "error"); assert.match(noResult.text, /VERIFICATION_TIMEOUT/);
});

test("polling: only active runs, every 2.5 s, stops at a terminal state or on error", () => {
  assert.equal(RUN_POLL_MS, 2500);
  assert.equal(runPollInterval(run("QUEUED")), 2500); assert.equal(runPollInterval(run("RUNNING")), 2500);
  assert.equal(runPollInterval(run("COMPLETED")), false); assert.equal(runPollInterval(run("INTERRUPTED")), false);
  assert.equal(runPollInterval(undefined), false); assert.equal(runPollInterval(run("RUNNING"), true), false, "a load error stops polling");
  const h = hooks();
  assert.match(norm(h), /refetchInterval: \(q\) => runPollInterval\(q\.state\.data, q\.state\.status === "error"\)/);
  assert.ok(!/refetchInterval/.test(h.split("useVerificationLatest")[1].split("useVerificationRun")[0]), "latest is not polled");
  assert.match(h, /refetchOnWindowFocus: false/);
});

test("start errors: 409 (with run id), 429, 422, permission, network, other", () => {
  const a = classifyVerifyError(err(409, { message: "A verification is already running.", runId: "run_abc-1" }));
  assert.equal(a.kind, "ACTIVE"); assert.equal(a.runId, "run_abc-1"); assert.match(a.message, /already active/);
  assert.equal(classifyVerifyError(err(409, { message: { message: "x", runId: "nested1" } })).runId, "nested1", "legacy nested body");
  assert.equal(classifyVerifyError(err(409, { message: "x", runId: "../etc/passwd" })).runId, null, "a malformed run id is never used");
  assert.equal(classifyVerifyError(err(409, {})).kind, "ACTIVE");
  const t = classifyVerifyError(err(429, { message: "ThrottlerException: Too Many Requests" })); assert.equal(t.kind, "RATE_LIMIT"); assert.match(t.message, /try again/i); assert.ok(!/Throttler/.test(t.message));
  const u = classifyVerifyError(err(422, { message: "Only a completed backup can be verified." })); assert.equal(u.kind, "INVALID"); assert.match(u.message, /completed backup/);
  assert.equal(classifyVerifyError(err(403, { message: "PERMISSION_DENIED" })).kind, "FORBIDDEN");
  assert.equal(classifyVerifyError(err(401, {})).kind, "FORBIDDEN");
  const n = classifyVerifyError(new Error("Network Error")); assert.equal(n.kind, "NETWORK"); assert.match(n.message, /Nothing was verified/);
  assert.equal(classifyVerifyError(err(404, {})).kind, "NOT_FOUND");
  const o = classifyVerifyError(err(500, { message: "Error at /srv/app/dist/x.js:10 password=hunter2" })); assert.equal(o.kind, "OTHER"); assert.ok(!/\/srv|hunter2/.test(o.message));
});

test("eligibility: DB backups only when completed and complete; CSV needs an identifiable archive", () => {
  assert.equal(dbVerifyEligibility({ status: "COMPLETED", complete: true }).eligible, true);
  for (const s of ["QUEUED", "RUNNING", "FAILED"]) assert.equal(dbVerifyEligibility({ status: s, complete: false }).eligible, false);
  assert.equal(dbVerifyEligibility({ status: "COMPLETED", complete: false }).eligible, false);
  assert.match(dbVerifyEligibility({ status: "FAILED" }).reason, /completed/i);
  assert.equal(dbVerifyEligibility(null).eligible, false);
  assert.equal(csvVerifyEligibility({ code: "CSVA-20260101-ABCDEF" }).eligible, true);
  assert.equal(csvVerifyEligibility({}).eligible, false);
});

test("CSV per-entry results: manifest/entry checks are grouped, missing/unexpected entries shown, nothing dropped", () => {
  const r = res("VERIFICATION_FAILED", [
    P("ARCHIVE_CHECKSUM"), P("ARCHIVE_SIZE"), P("ZIP_STRUCTURE"), P("MANIFEST_VALID"), P("MANIFEST_CHECKSUM"),
    F("MANIFEST_ENTRY_MISSING", "1 file(s) listed in the manifest are not in the archive: csv/orders.csv."), F("MANIFEST_ENTRY_UNEXPECTED", "1 entry is in the archive but not in the manifest: csv/extra.csv."),
    F("MANIFEST_ENTRY_CHECKSUM_MISMATCH", "1 file(s) do not match the SHA-256: csv/payments.csv."), S("MANIFEST_DIGEST", "No package digest."), P("SOMETHING_NEW"),
  ], [{ code: "MANIFEST_ENTRY_MISSING", message: "m" }]);
  const g = Object.fromEntries(groupChecks("CSV_ARCHIVE", r).map((x) => [x.key, x]));
  assert.deepEqual(g.checksum.checks.map((c) => c.code), ["ARCHIVE_CHECKSUM"]);
  assert.deepEqual(g.size.checks.map((c) => c.code), ["ARCHIVE_SIZE"]);
  assert.deepEqual(g.zip.checks.map((c) => c.code), ["ZIP_STRUCTURE"]);
  assert.deepEqual(g.manifest.checks.map((c) => c.code).sort(), ["MANIFEST_CHECKSUM", "MANIFEST_DIGEST", "MANIFEST_VALID"]);
  assert.deepEqual(g.entries.checks.map((c) => c.code), ["MANIFEST_ENTRY_MISSING", "MANIFEST_ENTRY_UNEXPECTED", "MANIFEST_ENTRY_CHECKSUM_MISMATCH"]);
  assert.match(g.entries.checks[0].message, /orders\.csv/);
  assert.equal(g.other.checks[0].code, "SOMETHING_NEW");
  assert.equal(groupChecks("CSV_ARCHIVE", r).flatMap((x) => x.checks).length, r.checks.length, "every check is shown");
  assert.equal(g.manifest.checks.find((c) => c.code === "MANIFEST_DIGEST").status, "SKIPPED", "skipped stays skipped");
});

test("DB result: checksum, file size, custom-format header and pg_restore --list are shown separately, with the not-a-restore notice", () => {
  const r = { ...res("VERIFIED", [P("CHECKSUM"), P("RECORD_SIZE"), P("CUSTOM_FORMAT_HEADER"), P("PG_RESTORE_LIST", "pg_restore --list read the archive table of contents (42 entries). This is a structural check only, not a restore test.")]), kind: "DB_BACKUP" };
  const g = groupChecks("DB_BACKUP", r);
  assert.deepEqual(g.map((x) => x.title), ["Checksum result", "File-size result", "PostgreSQL custom-format header", "pg_restore --list structural validation"]);
  assert.match(g[3].checks[0].message, /not a restore test/);
  assert.equal(groupChecks("DB_BACKUP", { checks: [P("CHECKSUM"), S("PG_RESTORE_LIST", "not run")] }).at(-1).checks[0].status, "SKIPPED");
  assert.equal(groupChecks("DB_BACKUP", { checks: [F("PG_RESTORE_MISSING", "pg_restore could not be started."), F("TOC_EMPTY", "empty")] }).length, 1);
  assert.match(DB_STRUCTURAL_NOTICE, /does NOT prove/); assert.match(DB_STRUCTURAL_NOTICE, /restore/i);
  const p = panel(); assert.match(p, /kind === "DB_BACKUP" \?/); assert.match(p, /DB_STRUCTURAL_NOTICE/);
});

test("legacy archive without a checksum can never display VERIFIED and is explained", () => {
  const legacy = ck("NOT_VERIFIED", null);
  assert.equal(hasChecksum(legacy), false);
  assert.equal(displayStatus(legacy), "NOT_VERIFIED"); assert.equal(displayStatus(ck("VERIFIED", null), res("VERIFIED", [P("A")])), "NOT_VERIFIED");
  assert.match(LEGACY_NO_CHECKSUM_NOTICE, /never receive a VERIFIED/);
  assert.match(panel(), /!checksum && <Alert[^>]*LEGACY_NO_CHECKSUM_NOTICE/);
  assert.match(panel(), /No checksum recorded/);
  assert.match(panel(), /No checksum · not verified/); assert.match(panel(), /Checksum generated · not verified/);
});

test("no fake percentage progress anywhere in the verification UI", () => {
  for (const [n, src] of [["panel", panel()], ["lib", stripComments(readSrc("src/lib/archiveVerification.ts"))]]) {
    assert.ok(!/<Progress|percent=|\bprogress\b\s*=|\d\s*%["'`]/.test(src.replace(/does not report a percentage/g, "")), `${n}: no progress bar or % literal`);
  }
  assert.ok(!/antd.*\bProgress\b/.test(panel()));
  assert.match(panel(), /does not report a percentage/);
});

test("safe display: paths, stack traces, URLs with credentials and secrets are never rendered", () => {
  assert.equal(safeText("failed at /var/lib/bikubuy/backups/DBB-1.dump now"), "failed at [path hidden] now");
  assert.ok(!/C:\\/.test(safeText("cannot open C:\\Users\\admin\\x.zip")));
  assert.ok(!/at Object/.test(safeText("boom\n    at Object.<anonymous> (/srv/x.js:1:2)\nnext")));
  assert.ok(!/hunter2|postgres:\/\//.test(safeText("postgres://u:hunter2@db/x password=hunter2")));
  assert.equal(safeText(undefined), ""); assert.ok(safeText("x".repeat(2000)).length <= 601);
  // details whitelist
  const d = safeDetails({ archiveBytes: 12, entryCount: 5, path: "/srv/secret", stack: "at x", pgRestoreVersion: "pg_restore (PostgreSQL) 16.3", manifestSidecar: "consistent", warning: "/srv/x" });
  assert.deepEqual(d.map((x) => x.label), ["Archive bytes", "ZIP entries", "pg_restore version", "Sidecar manifest"]);
  assert.ok(!JSON.stringify(d).includes("/srv"));
  assert.equal(groupChecks("CSV_ARCHIVE", { checks: [F("ARCHIVE_UNREADABLE", "cannot read /srv/data/x.zip")] })[0].checks[0].message, "cannot read [path hidden]");
});

test("durations are readable and honest", () => {
  assert.equal(formatDuration(850), "850 ms"); assert.equal(formatDuration(1234), "1.2 s"); assert.equal(formatDuration(125_000), "2 min 5 s");
  assert.equal(formatDuration(null), "-"); assert.equal(formatDuration(-1), "-");
});

test("permissions: CSV uses orders.csv_archive, DB uses system.db_backup; Verify is hidden without permission", () => {
  assert.match(csv(), /hasPermission\("orders\.csv_archive"\)/); assert.match(db(), /hasPermission\("system\.db_backup"\)/);
  assert.match(csv(), /VerifyRowButton canVerify=\{can\}/); assert.match(db(), /VerifyRowButton canVerify=\{can\}/);
  assert.match(panel(), /if \(!canVerify\) return null/);
  assert.match(panel(), /orders\.csv_archive/); assert.match(panel(), /system\.db_backup/);
  assert.match(csv(), /canVerify=\{can\}/); assert.match(db(), /canVerify=\{can\}/);
  assert.ok(!/\.csv_archive|db_backup/.test(hooks()), "hooks add no permission keys");
  const ep = readSrc("src/lib/endpoints.ts"); assert.match(ep, /verify: \(code: string\) => `\/v1\/csv-archive\/archives\/\$\{encodeURIComponent\(code\)\}\/verifications`/);
  assert.match(ep, /verify: \(id: string\) => `\/v1\/db-backup\/jobs\/\$\{encodeURIComponent\(id\)\}\/verifications`/);
  assert.match(ep, /verifyRun: \(runId: string\) => `\/v1\/csv-archive\/verification-runs/); assert.match(ep, /verifyRun: \(runId: string\) => `\/v1\/db-backup\/verification-runs/);
});

test("Verify action: only a started-once submit, disabled while submitting or active, 409 offers 'Inspect active run'", () => {
  const p = panel();
  assert.match(norm(p), /if \(!canVerify \|\| !eligible \|\| submitting\.current \|\| start\.isPending \|\| active\) return/);
  assert.match(p, /submitting\.current = true/); assert.match(p, /finally \{ submitting\.current = false/);
  assert.match(p, /info\.kind === "ACTIVE" && info\.runId\) setRunId\(info\.runId\)/);
  assert.match(p, /Inspect active run/);
  assert.match(p, /disabled=\{!eligible \|\| active\} loading=\{start\.isPending\}/);
  assert.match(p, /serverRunning && !runId\) setRunId\(serverRunning\)/, "an already active run is adopted after navigation/refresh");
  assert.match(p, /Refresh result/);
  // no success is claimed before the API says so: headline comes from run/result only
  assert.ok(!/toast\.success/.test(p));
});

test("the run is re-read after it ends exactly once, so list and detail show the API's final state", () => {
  const p = panel();
  assert.match(norm(p), /isRunTerminal\(runData\) && settled\.current !== runData\.runId/);
  assert.match(hooks(), /invalidateQueries\(\{ queryKey: \["archive-verification", kind, "latest", id\] \}\)/);
  assert.match(hooks(), /listKey\(kind\)/);
});

test("services call the 09CB endpoints and add nothing destructive", () => {
  for (const f of ["src/services/csvArchiveService.ts", "src/services/dbBackupService.ts"]) {
    const s = stripComments(readSrc(f));
    assert.match(s, /startVerification: async \(\w+: string\) => unwrap<VerificationRun>\(\(await clientApi\.post\(E\.verify\(\w+\), \{\}\)\)\.data\)/);
    assert.match(s, /latestVerification/); assert.match(s, /verificationRun/);
    assert.ok(!/\.delete\(|restore|cleanup|retention/i.test(s.replace(/restore\.?\s*$/gm, "")), `${f}: no delete/restore calls`);
  }
});

test("existing CSV archive screen keeps its create, review, download and detail workflows", () => {
  const c = csv();
  for (const needle of ["useArchivePreview()", "useCreateArchive()", "csvArchiveService.download(code)", "Review and create archive", "Generate archive", "ArchiveDetail", "Download ZIP", "Generated CSV archives", "orders.csv_archive"]) assert.ok(c.includes(needle), needle);
  assert.match(c, /VerificationStatusTag integrity=\{r\.integrity\}/);
  assert.match(c, /r\.readable === false/, "unreadable manifest archives are not verifiable");
  assert.ok(!c.includes("<Tag color={r.verified"), "the old always-'Not verified' tag is gone");
});

test("existing Database Backup screen keeps its start, history, readiness and download workflows", () => {
  const d = db();
  for (const needle of ["useStartBackup()", "useBackupList(page, can)", "useBackupHealth(can)", "dbBackupService.download(id)", "Start database backup", "Readiness", "CONFIRM_POINTS", "failureGuidance", "system.db_backup"]) assert.ok(d.includes(needle), needle);
  assert.match(d, /dbVerifyEligibility\(r\)\.eligible/);
  assert.match(d, /Backup file stored\. A checksum was recorded, but the backup has not been verified or test-restored\./);
  assert.match(d, /structurally verified\. This does not prove it can be restored/);
});

// ---- PHASE 09CD (regression)
test("[09CD] a past run's success headline is never shown as the current state when the backend status is not VERIFIED", () => {
  const p = panel();
  assert.match(norm(p), /rawHeadline\.tone === "success" && status !== "VERIFIED"/);
  assert.match(p, /not currently verified/);
  // the status itself still comes only from the backend integrity block + displayStatus (never from a client-held flag)
  assert.match(norm(p), /const status = displayStatus\(integrity, result, latest\.data\?\.verification\?\.changedSinceVerified\)/);
  assert.ok(!/useState<[^>]*VerificationStatus/.test(p), "no client-side verification status state");
});
test("[09CD] changed-since-verified and failed results override a stored VERIFIED in every display path", () => {
  const i = (st, changed) => ({ checksum: { status: "GENERATED", value: "ab".repeat(32) }, verification: { status: st, changedSinceVerified: changed } });
  assert.equal(displayStatus(i("VERIFIED", true)), "NOT_VERIFIED");
  assert.equal(displayStatus(i("NOT_VERIFIED", true)), "NOT_VERIFIED");
  assert.equal(displayStatus(i("VERIFICATION_FAILED", false), { outcome: "VERIFIED", failures: [], checks: [{ status: "PASSED" }] }), "VERIFICATION_FAILED", "a failed backend status is never upgraded by a result");
});
