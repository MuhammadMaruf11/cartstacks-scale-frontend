// Run with: node --test tests/p08c/historical-recovery-ui.test.mjs
// PHASE 08C - recovery UI: pure helpers (state, allowed actions, row retry, notices) plus source-level wiring checks.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { histState, histRecoveryActions, rowRetryState, histStateNotice, histActions, HIST_STATE_LABEL, HIST_STATE_COLOR } from "../../src/lib/historicalOrderImport.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const rec = (o = {}) => ({
  state: "INTERRUPTED", interruptedReason: "LEASE_EXPIRED", leaseActive: false, leaseExpiresAt: null,
  counts: { total: 10, pending: 3, imported: 5, failed: 1, duplicate: 1, invalid: 0 }, progressPercent: 60, expired: false,
  actions: { confirm: false, resume: true, retryFailed: true, retryRow: true, discard: true }, blocked: {}, discardNeedsConfirmation: true, ...o,
});
const batch = (o = {}) => ({ id: "b1", source: "legacy-x", adapter: "historical-legacy-v1", fileName: "f.json", fileSize: 1, status: "PROCESSING", totalRows: 10, validRows: 3, invalidRows: 0, duplicateRows: 1, importedRows: 5, failedRows: 1, createdAt: "2026-01-01", recovery: rec(), ...o });

test("state: the server's derived state wins; without it the stored status is mapped", () => {
  assert.equal(histState(batch()), "INTERRUPTED");
  const old = (status, importedRows = 0) => histState({ status, importedRows });
  assert.equal(old("PREVIEWED"), "PENDING");
  assert.equal(old("PROCESSING"), "PROCESSING");
  assert.equal(old("COMPLETED"), "COMPLETED");
  assert.equal(old("COMPLETED_WITH_ERRORS", 4), "PARTIALLY_COMPLETED");
  assert.equal(old("COMPLETED_WITH_ERRORS", 0), "FAILED");
  assert.equal(old("CANCELLED"), "DISCARDED");
  for (const k of ["PENDING", "PROCESSING", "INTERRUPTED", "PARTIALLY_COMPLETED", "FAILED", "COMPLETED", "DISCARDED"]) assert.ok(HIST_STATE_LABEL[k] && HIST_STATE_COLOR[k], k);
});

test("actions: buttons follow the server's flags and nothing is offered without them", () => {
  const a = histRecoveryActions(batch());
  assert.deepEqual({ r: a.canResume, all: a.canRetryAll, row: a.canRetryRow, d: a.canDiscard, c: a.canConfirm, dc: a.discardNeedsConfirmation }, { r: true, all: true, row: true, d: true, c: false, dc: true });
  const live = histRecoveryActions(batch({ recovery: rec({ state: "PROCESSING", leaseActive: true, actions: { confirm: false, resume: false, retryFailed: false, retryRow: false, discard: false }, blocked: { resume: "This batch is being processed right now." } }) }));
  assert.equal(live.canResume || live.canRetryAll || live.canRetryRow || live.canDiscard, false);
  assert.match(live.blocked.resume, /right now/);
  const none = histRecoveryActions({});
  assert.equal(Object.values(none).filter((v) => v === true).length, 0, "older server: no recovery action is shown");
  // the 08B rules are untouched
  assert.deepEqual(histActions({ ...batch(), recovery: undefined, status: "PREVIEWED", validRows: 8, importedRows: 0, failedRows: 0 }), { canConfirm: true, canContinue: false, canRetry: false, canDiscard: true, isFinished: false });
});

test("row retry: needs a FAILED row that is retryable AND a batch that allows it; the reason is shown otherwise", () => {
  const ok = rowRetryState({ status: "FAILED", retryable: true, retryBlockedReason: null }, batch());
  assert.deepEqual(ok, { allowed: true, reason: null });
  assert.equal(rowRetryState({ status: "IMPORTED", retryable: false, retryBlockedReason: "Only a failed row can be retried." }, batch()).reason, null, "no noise on rows that are not failed");
  assert.equal(rowRetryState({ status: "IMPORTED" }, batch()).allowed, false);
  const gone = rowRetryState({ status: "FAILED", retryable: false, retryBlockedReason: "The uploaded data for this row was removed by the retention policy. Upload the file again." }, batch());
  assert.equal(gone.allowed, false);
  assert.match(gone.reason, /retention policy/);
  const busy = rowRetryState({ status: "FAILED", retryable: true }, batch({ recovery: rec({ actions: { confirm: false, resume: false, retryFailed: false, retryRow: false, discard: false }, blocked: { retryRow: "This batch is being processed right now." } }) }));
  assert.equal(busy.allowed, false);
  assert.match(busy.reason, /right now/);
  assert.equal(rowRetryState({ status: "FAILED", retryable: true }, { recovery: undefined }).allowed, false);
});

test("notices explain each state in plain language and never mention customers", () => {
  const n = (o) => histStateNotice(batch(o));
  assert.match(n().message, /interrupted: 5 order\(s\) are imported, 3 are still waiting/);
  assert.match(n().detail, /never created again/);
  assert.equal(n({ recovery: rec({ interruptedReason: "STOPPED" }) }).type, "warning");
  assert.match(n({ recovery: rec({ state: "PARTIALLY_COMPLETED" }) }).message, /1 order\(s\) failed; 5 were imported and are kept/);
  assert.equal(n({ recovery: rec({ state: "FAILED" }), importedRows: 0 }).type, "error");
  assert.equal(n({ recovery: rec({ state: "COMPLETED" }) }).type, "success");
  assert.match(n({ recovery: rec({ state: "DISCARDED" }) }).message, /5 order\(s\) imported earlier were kept as read-only history/);
  assert.match(n({ recovery: rec({ state: "DISCARDED" }), importedRows: 0 }).message, /Nothing was imported/);
  assert.equal(histStateNotice(batch({ recovery: rec({ state: "PENDING" }) })), null);
});

// ------------------------------------------------------------------------------------------------ wiring
test("wiring: new endpoints and service calls use the existing authenticated client; discard sends confirm only when asked", () => {
  const ep = read("src/lib/endpoints.ts");
  assert.match(ep, /resume: \(id: string\) => `\/v1\/orders\/historical-imports\/\$\{id\}\/resume`/);
  assert.match(ep, /retryRow: \(id: string, rowId: string\) => `\/v1\/orders\/historical-imports\/\$\{id\}\/rows\/\$\{rowId\}\/retry`/);
  const svc = strip(read("src/services/historicalOrderImportService.ts"));
  assert.match(svc, /resume: async/); assert.match(svc, /retryRow: async/);
  assert.match(svc, /confirm \? \{ confirm: true \} : \{\}/);
  assert.equal(/fetch\(|XMLHttpRequest|axios\.create/.test(svc), false);
});

test("wiring: the batch screen offers recovery only from server flags, confirms destructive discard and guards double submission", () => {
  const bv = strip(read("src/app/admin/sales/orders/historical-import/_components/BatchView.tsx"));
  assert.match(bv, /rec\.canResume &&/);
  assert.match(bv, /execute\("resume"\)/);
  assert.match(bv, /canRetryAll &&/);
  assert.match(bv, /rowRetryState\(r, batch\)/);
  assert.match(bv, /retryRow\.mutate\(\{ id: batch\.id, rowId: r\.id \}\)/);
  // discard of a started batch: dialog with explicit acknowledgement, confirm: true, never a one-click action
  assert.match(bv, /discardNeedsConfirmation && <Button danger/);
  assert.match(bv, /disabled: !discardUnderstood/);
  assert.match(bv, /confirm: true/);
  assert.match(bv, /kept as read-only history|Orders already imported are kept as read-only history/);
  assert.equal((bv.match(/discard\.mutateAsync\(/g) ?? []).length, 2, "preview popconfirm + the confirmation dialog");
  // every recovery button is disabled while any run / row retry is in flight
  assert.match(bv, /const busyRun = run\.isPending \|\| retryRow\.isPending/);
  assert.match(bv, /state === "INTERRUPTED"/);
  const hook = strip(read("src/hooks/useHistoricalOrderImport.ts"));
  assert.match(hook, /useHistRetryRow/); assert.match(hook, /ALREADY_RUNNING/);
  assert.match(hook, /"confirm" \| "retry" \| "resume"/);
});

test("privacy and scope: no customer fields are rendered, and no stock / payment / e-mail / courier / other import APIs are called", () => {
  for (const f of ["src/app/admin/sales/orders/historical-import/page.tsx", "src/app/admin/sales/orders/historical-import/_components/BatchView.tsx", "src/hooks/useHistoricalOrderImport.ts", "src/services/historicalOrderImportService.ts", "src/lib/historicalOrderImport.ts"]) {
    const s = strip(read(f));
    assert.equal(/customerName|customerPhone|customerEmail|shippingAddress|\.phone\b|\.email\b/.test(s), false, `${f} renders no customer data`);
    assert.equal(/orders\.imports\b|bulkCsv|orderBulkCsvService|ordersService/.test(s), false, `${f} does not touch other import APIs`);
    assert.equal(/endpoints\.(payments|inventory|stock|notifications|couriers?|email)/i.test(s), false, `${f} calls no side-effect endpoint`);
  }
  assert.match(strip(read("src/app/admin/sales/orders/historical-import/_components/BatchView.tsx")), /not shown here/);
});

test("the Bulk CSV and order screens stay untouched; the page remains gated by orders.import", () => {
  assert.equal(/historical/i.test(read("src/app/admin/sales/orders/bulk-csv/page.tsx")), false);
  assert.match(strip(read("src/app/admin/sales/orders/historical-import/page.tsx")), /hasPermission\("orders\.import"\)/);
});
