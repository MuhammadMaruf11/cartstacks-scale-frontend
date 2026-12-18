// Run with: node --test tests/p09b/db-backup-ui.test.mjs
// PHASE 09B - Database Backup screen: pure helpers plus source-level wiring checks (the React screen is NOT rendered here).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CONFIRM_POINTS, integrityBadge, failureGuidance, formatBytes, hasActiveJob, isActive, isValidBackupId, pollInterval, progressText, startBlockReason, STATUS_LABEL,
} from "../../src/lib/dbBackup.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("only the four honest states exist and labels are plain", () => {
  assert.deepEqual(Object.keys(STATUS_LABEL), ["QUEUED", "RUNNING", "COMPLETED", "FAILED"]);
  assert.deepEqual(Object.values(STATUS_LABEL), ["Queued", "Running", "Completed", "Failed"]);
});

test("progress text shows bytes written only and never a percentage", () => {
  assert.equal(progressText({ status: "QUEUED", progress: null }), "Waiting to start.");
  const t = progressText({ status: "RUNNING", progress: { kind: "bytes-written", bytesWritten: 5 * 1024 * 1024 } });
  assert.match(t, /5\.0 MB written so far/); assert.ok(!/%|percent complete/i.test(t.replace("a percentage are not known", "")));
  assert.ok(!/\d\s*%/.test(t));
  assert.match(progressText({ status: "RUNNING", progress: { kind: "bytes-written", bytesWritten: null } }), /does not report a percentage/);
  assert.equal(progressText({ status: "COMPLETED", progress: null }), "");
  assert.ok(!/\d\s*%/.test(readFileSync(new URL("../../src/app/admin/settings/_components/DbBackup/DbBackupComp.tsx", import.meta.url), "utf8").replace(/%\)|100%/g, "")), "no percentage literal in the screen");
});

test("polling only while a backup is queued or running", () => {
  assert.equal(pollInterval([{ status: "COMPLETED" }, { status: "FAILED" }]), false);
  assert.equal(pollInterval(undefined), false);
  assert.equal(pollInterval([{ status: "RUNNING" }]), 3000); assert.equal(pollInterval([{ status: "QUEUED" }]), 3000);
  assert.ok(isActive({ status: "RUNNING" }) && !isActive({ status: "FAILED" }) && hasActiveJob([{ status: "QUEUED" }]));
});

test("start is blocked while a backup is active or the server is not ready, with the reason shown", () => {
  assert.equal(startBlockReason({ ready: true, problems: [] }, { items: [] }), null);
  assert.match(startBlockReason({ ready: true, problems: [] }, { items: [{ status: "RUNNING" }] }), /already queued or running/);
  assert.equal(startBlockReason({ ready: false, problems: ["pg_dump missing"] }, { items: [] }), "pg_dump missing");
  assert.equal(startBlockReason(undefined, undefined), null, "unknown readiness does not block; the server decides");
});

test("confirmation text states what the backup contains and does not claim verification", () => {
  const t = CONFIRM_POINTS.join(" ");
  assert.match(t, /Nothing in the database is changed, deleted or restored/); assert.match(t, /ALL data/); assert.match(t, /NOT verified or test-restored/); assert.match(t, /Only one backup can run at a time/);
});

test("failure guidance is specific per code and has a safe default; no raw technical text is invented", () => {
  for (const c of ["TOOL_MISSING", "VERSION_MISMATCH", "AUTH", "CONNECT", "TIMEOUT", "DISK_FULL", "INTERRUPTED", "EMPTY_OUTPUT"]) assert.match(failureGuidance(c), /retry|Retry|new backup/i);
  assert.match(failureGuidance("TOOL_MISSING"), /host-run backend.*DB_BACKUP_PG_DUMP_PATH/);
  assert.match(failureGuidance(null), /Nothing was stored/);
  assert.match(failureGuidance("SOMETHING_NEW"), /Nothing was stored/);
});

test("ids and sizes", () => {
  assert.ok(isValidBackupId("DBB-20261205-0A0B0C"));
  for (const bad of ["../x", "DBB-20261205-ZZZZZZ", "dbb-20261205-0a0b0c", "", "DBB-20261205-0A0B0C/..", null, 5]) assert.equal(isValidBackupId(bad), false);
  assert.equal(formatBytes(null), "-"); assert.equal(formatBytes(512), "512 B"); assert.equal(formatBytes(1536), "1.5 KB"); assert.equal(formatBytes(3 * 1024 ** 3), "3.0 GB");
});

test("wiring: endpoints, service, hooks, page, sidebar and permission gating", () => {
  const ep = read("src/lib/endpoints.ts");
  assert.match(ep, /dbBackup: \{[\s\S]*?health: "\/v1\/db-backup\/health"[\s\S]*?jobs: "\/v1\/db-backup\/jobs"/);
  const svc = strip(read("src/services/dbBackupService.ts"));
  assert.match(svc, /clientApi\.post\(E\.jobs, \{ confirm: true \}\)/); assert.match(svc, /isValidBackupId\(id\)/); assert.match(svc, /responseType: "blob"/);
  assert.ok(!/clientApi\.(put|patch|delete)\(/.test(svc), "no update/delete/restore calls exist");
  const comp = strip(read("src/app/admin/settings/_components/DbBackup/DbBackupComp.tsx"));
  assert.match(comp, /hasPermission\("system\.db_backup"\)/); assert.match(comp, /Start database backup…/); assert.match(comp, /disabled=\{!understood\}|disabled: !understood/);
  assert.match(comp, /VerificationStatusTag/); assert.match(comp, /has not been verified or test-restored/); // 09CC: the integrity column now uses the shared VerificationStatusTag
  assert.ok(!/sha-?256|checksum:\s*true|verified:\s*true|>\s*Verified\s*<|label="Verified"|color="green">Verified/i.test(comp), "never claims verification or shows a checksum");
  assert.ok(!/>\s*Restore|Restore (now|backup)|onClick=\{[^}]*restore/i.test(comp), "no restore action exists");
  assert.match(strip(read("src/app/admin/settings/database-backup/page.tsx")), /DbBackupComp/);
  const side = read("src/app/admin/_components/constant/adminSidebarData.tsx");
  assert.match(side, /name: "Database Backup",\s*path: "\/admin\/settings\/backups"/);
  assert.match(side, /\{ name: "Backup History", path: "\/admin\/settings\/backups", permission: "system\.db_backup" \}/);
  assert.match(side, /\{ name: "Full Database Backup", path: "\/admin\/settings\/database-backup", permission: "system\.db_backup" \}/);
  assert.match(side, /RESTORE_REHEARSAL_UI_ENABLED[\s\S]*?Database Restore Rehearsal[\s\S]*?system\.db_restore_rehearsal/);
  assert.equal((side.match(/name: "Database Backup"/g) ?? []).length, 1);
  const nav = strip(read("src/app/admin/_components/common/AdminSidebar.tsx"));
  assert.match(nav, /activeChildPath\(children/); assert.match(nav, /aria-current=\{child\.path === active \? "page"/);
});

test("scheduled history stays read-only and links to the canonical backup manager", () => {
  const legacy = read("src/app/admin/settings/(site-settings)/backups/page.tsx");
  assert.match(legacy, /clientApi\.get\("\/v1\/backups"/);
  assert.match(legacy, /Scheduled Backup History/);
  assert.match(legacy, /href="\/admin\/settings\/database-backup"/);
  assert.ok(!/Back up now|\/v1\/backups\/run|BackupHealthPanel|data\?\.restore/.test(legacy));
  assert.ok(!/manual, run by an operator/.test(legacy));
  assert.ok(!/db-backup|system\.db_backup/.test(read("src/app/admin/sales/_components/CsvArchive/CsvArchiveComp.tsx")));
});

test("restore rehearsal remains a distinct disposable restore flow over canonical completed backups", () => {
  const comp = read("src/app/admin/settings/_components/RestoreRehearsal/RestoreRehearsalComp.tsx");
  const svc = read("src/services/dbBackupService.ts");
  const restoreSvc = read("src/services/dbRestoreRehearsalService.ts");
  const endpoints = read("src/lib/endpoints.ts");
  const page = read("src/app/admin/settings/restore-rehearsal/page.tsx");
  assert.match(comp, /dbBackupService\.list/);
  assert.match(comp, /dbRestoreRehearsalService as api/);
  assert.match(restoreSvc, /clientApi\.post\(E\.root, \{ backupId, confirm: true, retainDatabase \}\)/);
  assert.match(endpoints, /root: "\/v1\/db-restore-rehearsals"/);
  assert.match(page, /harness-owned disposable scratch database/);
  assert.match(svc, /jobs/);
  assert.match(comp, /Recovery readiness/);
  assert.match(comp, /COMPLETED means pg_restore exited normally/);
  assert.match(comp, /09DBB/); assert.match(comp, /09DBC/); assert.match(comp, /09DBD/);
  assert.match(page, /if \(!RESTORE_REHEARSAL_UI_ENABLED\) notFound\(\)/);
  assert.match(page, /RESTORE_REHEARSAL_UI_ENABLED/);
});

test("09CA integrity badge: a generated checksum is never shown as verified; legacy/no checksum is shown as such", () => {
  const gen = { checksum: { status: "GENERATED" }, verification: { status: "NOT_VERIFIED" } };
  assert.deepEqual(integrityBadge(gen), { label: "Checksum generated · not verified", color: "blue" });
  assert.deepEqual(integrityBadge({ checksum: { status: "NOT_AVAILABLE" }, verification: { status: "NOT_VERIFIED" } }), { label: "No checksum · not verified", color: "default" });
  assert.equal(integrityBadge(undefined).label, "No checksum · not verified");
  assert.equal(integrityBadge({ checksum: { status: "GENERATED" }, verification: { status: "VERIFICATION_FAILED" } }).color, "red");
  assert.equal(integrityBadge({ checksum: { status: "NOT_AVAILABLE" }, verification: { status: "VERIFIED" } }).label, "No checksum · not verified", "VERIFIED without a checksum is not trusted");
  const comp = readFileSync(new URL("../../src/app/admin/settings/_components/DbBackup/DbBackupComp.tsx", import.meta.url), "utf8");
  assert.match(comp, /VerificationStatusTag integrity=\{r\.integrity\}/); // 09CC: was integrityBadge(r.integrity) assert.match(comp, /label="Checksum"/);
});
