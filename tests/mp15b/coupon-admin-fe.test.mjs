// MP15B frontend regression tests. Run: node --test tests/mp15b/coupon-admin-fe.test.mjs   (Node 22+, types stripped natively)
// [BEHAVIOUR] the pure view-state helpers are executed. [SOURCE-CONTRACT] the pages are read in a layout-independent form and
// checked for the wiring that matters. There is NO rendered-browser test here: antd / next are not installable offline.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { norm, stripComments, readSrc } from "../_lib/source.mjs";
import {
  listViewState, detailViewState, canDeleteCoupon, apiErrorMessage, GENERATED_DELETE_BLOCKED, STATUS_COLOR,
} from "../../src/app/admin/settings/(page-settings)/coupon/_components/couponAdmin.ts";

const DIR = "src/app/admin/settings/(page-settings)/coupon";
const table = norm(stripComments(readSrc(`${DIR}/_components/CouponTable.tsx`)));
const detail = norm(stripComments(readSrc(`${DIR}/[id]/page.tsx`)));
const builder = norm(stripComments(readSrc("src/app/admin/homepage-builder/_components/SectionEditor.tsx")));

// ---------------------------------------------------------------- behaviour
test("[BEHAVIOUR] list state: loading / error / empty / ready; a failure with nothing to show is an ERROR, not 'no coupons'", () => {
  assert.equal(listViewState({ isLoading: true, isError: false, rowCount: 0 }), "loading");
  assert.equal(listViewState({ isLoading: false, isError: true, rowCount: 0 }), "error");
  assert.equal(listViewState({ isLoading: false, isError: false, rowCount: 0 }), "empty");
  assert.equal(listViewState({ isLoading: false, isError: false, rowCount: 3 }), "ready");
  // a refetch error while rows are visible keeps the rows
  assert.equal(listViewState({ isLoading: false, isError: true, rowCount: 3 }), "ready");
});

test("[BEHAVIOUR] detail state: an API error or a missing coupon can never be 'ready' (the only state that renders the form)", () => {
  const c = { id: "c1" };
  assert.equal(detailViewState({ isLoading: true, isError: false, coupon: undefined }), "loading");
  assert.equal(detailViewState({ isLoading: false, isError: true, coupon: undefined }), "error");
  assert.equal(detailViewState({ isLoading: false, isError: true, coupon: c }), "error", "stale data does not hide an error");
  for (const bad of [undefined, null, {}, "", 0, []]) assert.notEqual(detailViewState({ isLoading: false, isError: false, coupon: bad }), "ready", JSON.stringify(bad));
  assert.equal(detailViewState({ isLoading: false, isError: false, coupon: undefined }), "empty");
  assert.equal(detailViewState({ isLoading: false, isError: false, coupon: c }), "ready");
});

test("[BEHAVIOUR] generated coupons are never deletable in the UI (the backend refuses too); manual ones are", () => {
  assert.equal(canDeleteCoupon({ isGenerated: true }), false);
  assert.equal(canDeleteCoupon({ isGenerated: false }), true);
  assert.equal(canDeleteCoupon({}), true);
  assert.equal(canDeleteCoupon(null), false);
  assert.match(GENERATED_DELETE_BLOCKED, /Disable/);
  assert.doesNotMatch(GENERATED_DELETE_BLOCKED, /releases|slot/i, "the old 'deleting is allowed' wording is gone");
});

test("[BEHAVIOUR] apiErrorMessage: string, array and missing messages; never an object", () => {
  assert.equal(apiErrorMessage({ response: { data: { message: "Coupon not found" } } }, "x"), "Coupon not found");
  assert.equal(apiErrorMessage({ response: { data: { message: ["a", "b"] } } }, "x"), "a, b");
  assert.equal(apiErrorMessage(new Error("boom"), "fallback"), "fallback");
  assert.equal(apiErrorMessage(null, "fallback"), "fallback");
  assert.equal(apiErrorMessage({ response: { data: { message: { nested: 1 } } } }, "fallback"), "fallback");
});

test("[BEHAVIOUR] every status the API can return has a tag colour", () => {
  for (const s of ["ACTIVE", "USED", "EXPIRED", "UPCOMING", "INACTIVE"]) assert.ok(STATUS_COLOR[s], s);
});

// ---------------------------------------------------------------- source contracts: list
test("[SOURCE-CONTRACT] list: error banner with Retry (refetch), loading state, filter-aware empty text, table hidden on a hard error", () => {
  assert.match(table, /isError, error, refetch/);
  assert.match(table, /listViewState\(\{ isLoading, isError, rowCount: coupons\.length \}\)/);
  assert.match(table, /<Alert type="error"[^>]*message=\{viewState === "error" \? "Could not load coupons\./);
  assert.match(table, /<Button size="small" onClick=\{\(\) => refetch\(\)\}>Retry<\/Button>/);
  assert.match(table, /\{viewState !== "error" && \(<Table/);
  assert.match(table, /loading=\{isLoading \|\| isFetching\}/);
  assert.match(table, /No coupons match these filters\./);
  assert.match(table, /No coupons yet\./);
});

test("[SOURCE-CONTRACT] list: generated/manual, status, search and paging all go to the server; every filter returns to page 1; page size is within the API clamp", () => {
  assert.match(table, /useCoupons\(\{ page, limit: PAGE_SIZE, source: source === "all" \? undefined : source, status, search: search \|\| undefined\s*\}\)/);
  const size = Number(/const PAGE_SIZE = (\d+)/.exec(table)?.[1]);
  assert.ok(size >= 1 && size <= 100, `PAGE_SIZE ${size} must fit the backend clamp (1..100)`);
  assert.match(table, /setSource\(v as Source\); setPage\(1\)/);
  assert.match(table, /setStatus\(v\); setPage\(1\)/);
  assert.match(table, /setSearch\(searchInput\.trim\(\)\); setPage\(1\)/);
  // no client-side shaping of the server's page
  assert.doesNotMatch(table, /coupons\.(filter|slice|sort)\(/);
  assert.match(readSrc("src/hooks/useCoupons.ts"), /queryKey: \["coupons", params\]/);
  assert.match(readSrc("src/services/couponService.ts"), /clientApi\.get\(endpoints\.coupons\.list, \{ params \}\)/);
});

test("[SOURCE-CONTRACT] list: delete is a confirm for manual coupons only; generated coupons get a DISABLED delete with the reason, Disable stays", () => {
  assert.match(table, /canDeleteCoupon\(r\) \? \(<Popconfirm title="Delete this coupon\?"/);
  assert.match(table, /<Tooltip title=\{GENERATED_DELETE_BLOCKED\}>.*disabled/);
  assert.equal((table.match(/<Popconfirm/g) ?? []).length, 1, "exactly one delete confirm exists, and it is behind canDeleteCoupon");
  assert.match(table, /updateCoupon\(\{ id: r\.id, data: \{ isActive: !r\.isActive \} \}\)/);
});

test("[SOURCE-CONTRACT] list shows only masked owner data; no raw phone or key is read anywhere in the admin coupon UI", () => {
  assert.match(table, /r\.ownerPhoneMasked/);
  const files = [];
  const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
  walk(new URL(`../../${DIR}`, import.meta.url).pathname);
  for (const f of files) {
    const src = stripComments(readSrc(f.slice(f.indexOf("src/"))));
    assert.doesNotMatch(src, /generatedPhoneKey|\.phoneNumber\b|sourceOrderId/, f);
  }
});

// ---------------------------------------------------------------- source contracts: detail
test("[SOURCE-CONTRACT] detail: loading skeleton, error with Retry, not-found with a way back — and the form is reachable ONLY after those returns", () => {
  assert.match(detail, /const \{ data, isLoading, isError, error, refetch, isFetching \} = useCoupon\(id\)/);
  assert.match(detail, /detailViewState\(\{ isLoading, isError, coupon \}\)/);
  const iLoading = detail.indexOf('if (state === "loading")');
  const iErr = detail.indexOf('if (state === "error" || state === "empty")');
  const iForm = detail.indexOf("<CouponForm");
  assert.ok(iLoading > 0 && iErr > iLoading && iForm > iErr, "form comes after both early returns");
  assert.equal((detail.match(/<CouponForm/g) ?? []).length, 1);
  assert.match(detail, /<Skeleton active/);
  assert.match(detail, /Could not load this coupon\./);
  assert.match(detail, /This coupon was not found\./);
  assert.match(detail, /onClick=\{\(\) => refetch\(\)\}>Retry<\/Button>/);
  assert.match(detail, /href="\/admin\/settings\/coupon"/);
  // the edit form is fed the loaded coupon, never `undefined`-by-default
  assert.match(detail, /<CouponForm initialValues=\{coupon\} isEditMode=\{true\} couponId=\{id\}/);
});

test("[SOURCE-CONTRACT] detail: a 4xx is shown at once (no 3x retry delay) but a network blip is retried", () => {
  const hook = norm(stripComments(readSrc("src/hooks/useCoupons.ts")));
  assert.match(hook, /retry: \(count, err: any\) => \{ const st = err\?\.response\?\.status; return !\(typeof st === "number" && st >= 400 && st < 500\) && count < 2;/);
});

// ---------------------------------------------------------------- Homepage Builder picker regression
test("[REGRESSION] Homepage Builder coupon picker asks for source=manual and drops anything flagged isGenerated (phoneNumber / sourceOrderId are no longer in the admin API)", () => {
  assert.match(builder, /couponService\.getAll\(\{ limit: 100, source: "manual" \}\)/);
  assert.match(builder, /\.filter\(\(c\) => !c\.isGenerated\)/);
  assert.doesNotMatch(builder, /c\.phoneNumber|c\.sourceOrderId/, "must not depend on fields the API no longer returns");
  const limit = Number(/limit: (\d+), source: "manual"/.exec(builder)?.[1]);
  assert.ok(limit <= 100, "within the backend clamp");
});

test("[REGRESSION] the picker's filter, executed on an admin-shaped payload, keeps manual coupons and drops generated ones", () => {
  const m = /\.filter\((\(c\) => [^)]+)\)\s*\.map/.exec(builder) ?? /\.filter\((\(c\) => !c\.isGenerated)\)/.exec(builder);
  const keep = eval(m[1]);
  // shape produced by toAdminCouponView: no phoneNumber, no sourceOrderId
  const rows = [{ id: "m1", isGenerated: false }, { id: "g1", isGenerated: true, ownerPhoneMasked: "017******78" }, { id: "m2", isGenerated: false }];
  assert.deepEqual(rows.filter(keep).map((r) => r.id), ["m1", "m2"]);
});
