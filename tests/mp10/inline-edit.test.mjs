// Mini Phase 10 - Product List inline Price & Stock (frontend logic). Run: node --test tests/mp10/inline-edit.test.mjs
// REAL project code: lib/inlineProductEdit.ts, hooks/useInlineEditor.ts. STAND-INS (tests/mp10/harness.mjs): a tiny hooks runtime for react;
// the network call is an injected fake. Not a browser: the rendered component is covered by tests/mp10/mp10.browser.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderHook } from "./harness.mjs";

const L = await import("../../src/lib/inlineProductEdit.ts");
const { useInlineEditor } = await import("../../src/hooks/useInlineEditor.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const httpErr = (status, data) => ({ response: { status, data } });
const tick = () => new Promise((r) => setImmediate(r));

// ------------------------------------------------------------------------------ validation
test("price: integer only - decimals, negative, invalid rejected before any request", () => {
  for (const ok of ["0", "25", " 4500 "]) assert.equal(L.checkInlinePrice(ok).ok, true, ok);
  for (const bad of ["12.5", "12.0", "-1", "abc", "1e3", "", "  ", "0x10", "10000000000"]) assert.equal(L.checkInlinePrice(bad).ok, false, bad);
  assert.match(L.checkInlinePrice("12.5").message, /decimals/);
  assert.match(L.checkInlinePrice("-4").message, /negative/);
  assert.equal(L.checkInlinePrice("").message, "Enter a price.");
});

test("stock: whole non-negative only; invalid, negative and decimal rejected", () => {
  for (const [v, n] of [["0", 0], ["7", 7], [" 12 ", 12]]) assert.deepEqual(L.checkWholeQuantity(v), { ok: true, value: n });
  for (const bad of ["1.5", "1.0", ".5", "-1", "", " ", "abc", "1e3", "0x10", "2147483648", null, true, undefined]) assert.equal(L.checkWholeQuantity(bad).ok, false, String(bad));
  assert.match(L.checkWholeQuantity("2.5").message, /decimals/);
  assert.match(L.checkWholeQuantity("-2").message, /negative/);
});

test("permissions: both editors need exactly the server's key sets; loading/unknown = no controls", () => {
  const has = (set) => (keys) => keys.every((k) => set.has(k));
  assert.equal(L.canInlineEdit("price", has(new Set(["products.view", "products.manage_price"]))), true);
  assert.equal(L.canInlineEdit("price", has(new Set(["products.view"]))), false);
  assert.equal(L.canInlineEdit("price", has(new Set(["products.manage_price"]))), false);
  assert.equal(L.canInlineEdit("stock", has(new Set(["products.view", "products.manage_stock", "inventory.adjust"]))), true);
  assert.equal(L.canInlineEdit("stock", has(new Set(["products.view", "products.manage_stock"]))), false, "no ledger permission");
  assert.equal(L.canInlineEdit("stock", has(new Set(["products.view", "products.manage_price", "inventory.adjust"]))), false);
  assert.equal(L.canInlineEdit("stock", () => false), false);
});

test("error classification: stale, validation, forbidden, network, conflict", () => {
  const row = { id: "p1" };
  const stale = L.classifySaveError(httpErr(409, { code: "STALE_STOCK", message: "changed", current: 7, product: row }));
  assert.deepEqual([stale.kind, stale.current, stale.product], ["stale", 7, row]);
  assert.equal(L.classifySaveError(httpErr(409, { code: "STALE_PRICE", message: "x" })).kind, "stale");
  assert.equal(L.classifySaveError(httpErr(409, { code: "REQUEST_ID_REUSED", message: "x" })).kind, "conflict");
  assert.equal(L.classifySaveError(httpErr(400, { message: ["price must be a whole number (no decimals)"] })).message, "price must be a whole number (no decimals)");
  assert.equal(L.classifySaveError(httpErr(403, { message: "PERMISSION_DENIED: missing [x]" })).kind, "forbidden");
  assert.equal(L.classifySaveError(httpErr(404, {})).kind, "not_found");
  const net = L.classifySaveError(new Error("Network Error"));
  assert.equal(net.kind, "network");
  assert.match(net.message, /not confirmed/);
  assert.equal(L.classifySaveError(httpErr(500, { message: "boom" })).kind, "other");
  assert.ok(L.makeRequestId().length >= 8);
});

test("replaceProductRow patches only the matching row, keeps everything else by reference, ignores other cache shapes", () => {
  const a = { id: "a", name: "A", variations: [{ id: "v", price: 1 }] }, b = { id: "b", variations: [] };
  const cache = { success: true, data: { data: [a, b], meta: { total: 2, page: 1 } } };
  const next = L.replaceProductRow(cache, { id: "a", variations: [{ id: "v", price: 9 }] });
  assert.equal(next.data.data[0].variations[0].price, 9);
  assert.equal(next.data.data[0].name, "A");
  assert.equal(next.data.data[1], b, "other rows untouched (same reference)");
  assert.equal(next.data.meta, cache.data.meta, "pagination meta untouched");
  assert.equal(cache.data.data[0].variations[0].price, 1, "input not mutated");
  const legacy = { data: { products: [a], meta: {} } };
  assert.equal(L.replaceProductRow(legacy, { id: "a", name: "A2" }).data.products[0].name, "A2");
  for (const other of [cache, { data: { id: "z", slug: "s" } }, null, undefined, { data: [] }, "x"]) assert.equal(L.replaceProductRow(other, { id: "nope" }), other);
  assert.equal(L.replaceProductRow(cache, null), cache);
});

// ------------------------------------------------------------------------------ editor state machine
function mount({ kind = "stock", current = 10, save, applied = [] } = {}) {
  let cur = current;
  const calls = [];
  const fake = save ?? (async (p) => { calls.push(p); return { product: { id: "p1", marker: p.value } }; });
  const wrapped = async (p) => { calls.push(p); return fake(p); };
  const h = renderHook(() => useInlineEditor({ kind, current: cur, save: save ? wrapped : fake, onServerProduct: (pr) => applied.push(pr) }));
  if (!save) calls.length = 0;
  return { h, calls, applied, setCurrent: (v) => { cur = v; globalThis.__R.render(); } };
}

test("edit -> cancel: nothing is sent, value untouched, controls return to idle", () => {
  const m = mount();
  assert.equal(m.h.current.mode, "idle");
  m.h.current.start();
  assert.equal(m.h.current.mode, "editing");
  assert.equal(m.h.current.draft, "10");
  m.h.current.change("99");
  m.h.current.cancel();
  assert.equal(m.h.current.mode, "idle");
  assert.equal(m.calls.length, 0);
  m.h.current.start();
  assert.equal(m.h.current.draft, "10", "a cancelled draft is discarded");
});

test("invalid input stays in the editor with a message and sends NOTHING", async () => {
  for (const [kind, bad] of [["price", "12.5"], ["price", "-3"], ["stock", "1.5"], ["stock", "-1"], ["stock", "abc"], ["stock", ""]]) {
    const m = mount({ kind });
    m.h.current.start(); m.h.current.change(bad);
    await m.h.current.submit();
    assert.equal(m.h.current.mode, "editing", `${kind} ${bad}`);
    assert.ok(m.h.current.error, `${kind} ${bad}`);
    assert.equal(m.calls.length, 0);
  }
});

test("unchanged value closes without a request", async () => {
  const m = mount();
  m.h.current.start();
  await m.h.current.submit();
  assert.equal(m.h.current.mode, "idle");
  assert.equal(m.calls.length, 0);
});

test("save: loading state while pending, then success applies the SERVER row and returns to idle", async () => {
  let release; const gate = new Promise((r) => (release = r));
  const applied = [];
  const m = mount({ applied, save: async () => { await gate; return { product: { id: "p1", authoritative: true } }; } });
  m.h.current.start(); m.h.current.change("4");
  const p = m.h.current.submit();
  assert.equal(m.h.current.mode, "saving");
  assert.equal(m.h.current.saving, true);
  assert.equal(applied.length, 0, "nothing is applied optimistically");
  release(); await p;
  assert.equal(m.h.current.mode, "idle");
  assert.deepEqual(applied, [{ id: "p1", authoritative: true }]);
  assert.ok(m.h.current.savedAt);
  assert.equal(m.h.current.error, null);
});

test("duplicate submission: Enter + click + key repeat while saving send exactly ONE request", async () => {
  let release; const gate = new Promise((r) => (release = r));
  const m = mount({ save: async () => { await gate; return { product: { id: "p1" } }; } });
  m.h.current.start(); m.h.current.change("4");
  const first = m.h.current.submit();
  const second = m.h.current.submit();
  const third = m.h.current.submit();
  m.h.current.cancel(); // cancel is ignored while in flight
  m.h.current.change("77"); // typing is ignored while in flight
  assert.equal(m.h.current.mode, "saving");
  release(); await Promise.all([first, second, third]);
  assert.equal(m.calls.length, 1);
  assert.equal(m.calls[0].value, 4);
  assert.equal(m.calls[0].expected, 10);
});

test("failure keeps the editor open with the server's message; a network failure retries with the SAME request id", async () => {
  let n = 0; const ids = [];
  const m = mount({ save: async (p) => { ids.push(p.requestId); if (++n === 1) throw new Error("Network Error"); return { product: { id: "p1" } }; } });
  m.h.current.start(); m.h.current.change("3");
  await m.h.current.submit();
  assert.equal(m.h.current.mode, "editing");
  assert.match(m.h.current.error, /not confirmed/);
  assert.equal(m.h.current.draft, "3", "the typed value is kept for the retry");
  await m.h.current.submit();
  assert.equal(m.h.current.mode, "idle");
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1], "retry of the same save reuses the id -> the server cannot write a 2nd movement");
});

test("a changed value gets a NEW request id; a definite rejection does not reuse the old one", async () => {
  const ids = [];
  const m = mount({ save: async (p) => { ids.push(p.requestId); throw httpErr(400, { message: "nope" }); } });
  m.h.current.start(); m.h.current.change("3"); await m.h.current.submit();
  m.h.current.change("4"); await m.h.current.submit();
  m.h.current.change("4"); await m.h.current.submit();
  assert.notEqual(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2], "400 is a definite answer: next attempt is a new save");
  assert.equal(m.h.current.error, "nope");
});

test("stale/concurrent update: the latest server row is applied, the editor closes with a message, nothing is overwritten", async () => {
  const fresh = { id: "p1", variations: [{ id: "v", stock: 7 }] };
  const m = mount({ save: async () => { throw httpErr(409, { code: "STALE_STOCK", message: "Stock changed since you opened it.", current: 7, product: fresh }); } });
  m.h.current.start(); m.h.current.change("50");
  await m.h.current.submit();
  assert.equal(m.h.current.mode, "idle");
  assert.deepEqual(m.applied, [fresh]);
  assert.equal(m.h.current.notice, "Stock changed since you opened it.");
  m.h.current.start();
  assert.equal(m.h.current.notice, null, "starting a new edit clears the notice");
});

test("expected value is the one shown when editing STARTED (not whatever the list holds when Save is pressed)", async () => {
  const m = mount({ current: 10 });
  m.h.current.start(); m.h.current.change("12");
  m.setCurrent(8); // list changed underneath while typing
  await m.h.current.submit();
  assert.equal(m.calls[0].expected, 10, "server will see the mismatch and answer stale instead of overwriting 8");
});

// ------------------------------------------------------------------------------ wiring (source level)
test("[SOURCE-LEVEL] ProductTable: editors only with the server's permission sets, in table AND mobile cards; existing features kept", () => {
  const t = src("src/app/admin/products/_components/ProductsComp/ProductTable.tsx");
  assert.match(t, /canInlineEdit\("price", hasAllPermissions\)/);
  assert.match(t, /canInlineEdit\("stock", hasAllPermissions\)/);
  assert.equal((t.match(/<PriceCell record=\{r\} canEdit=\{canEditPrice\} \/>/g) || []).length, 2, "desktop column + mobile card");
  assert.equal((t.match(/<StockCell record=\{r\} canEdit=\{canEditStock\} \/>/g) || []).length, 2);
  assert.match(t, /if \(!canEdit \|\| vs\.length === 0\) return summary;/);
  for (const kept of ["rowSelection", "selectedRowKeys", "onSelectionChange", "preserveSelectedRowKeys", "pagination={pagination}", "Show price by variation", "Show stock by variation", "isMobile", "menuFor"]) assert.ok(t.includes(kept), kept);
});

test("[SOURCE-LEVEL] list page file is unchanged by MP10 (search/filters/sort/pagination/bulk live there)", () => {
  const idx = src("src/app/admin/products/_components/ProductsComp/index.tsx");
  assert.ok(!/inline/i.test(idx));
});

test("[SOURCE-LEVEL] cache update patches in place and never refetches the visible page", () => {
  const g = src("src/hooks/useInlineProductSave.ts");
  assert.match(g, /refetchType: "none"/);
  assert.match(g, /setQueriesData/);
  assert.ok(!/onMutate/.test(g.replace(/\/\/.*$/gm, "")), "no optimistic update");
  assert.match(src("src/lib/endpoints.ts"), /updateVariationStock: \(id: string, variationId: string\)/);
});
