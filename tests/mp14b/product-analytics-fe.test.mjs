// Run: node --import ./tests/mp14b/register.mjs --test tests/mp14b/product-analytics-fe.test.mjs   (Node 22+, no node_modules needed)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseSummary, pageProductIds, chunkIds, metricCells, analyticsAllowed, METRIC_LABELS, SUMMARY_BATCH_SIZE, ZERO_METRICS,
} from "../../src/lib/productAnalytics.ts";
import { buildProductEvent, createProductEventGuard, CLIENT_WINDOW_MS } from "../../src/lib/productEvents.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const SID = "0123456789abcdef-session";

// ---------------------------------------------------------------- list metrics
test("parseSummary reads the enveloped or bare body, clamps junk to 0 and ignores rows without an id", () => {
  const row = { productId: "p1", views: 5, clicks: 3, addToCart: 2, incompleteOrders: 1, orders: 4 };
  const expected = { p1: { views: 5, clicks: 3, addToCart: 2, incompleteOrders: 1, orders: 4 } };
  assert.deepEqual(parseSummary({ success: true, data: { items: [row] } }), expected);
  assert.deepEqual(parseSummary({ items: [row] }), expected);
  assert.deepEqual(parseSummary({ data: { items: [{ productId: "p2", views: -3, clicks: "x", addToCart: null }, { views: 1 }, null] } }), {
    p2: { ...ZERO_METRICS },
  });
  assert.deepEqual(parseSummary(undefined), {});
  assert.deepEqual(parseSummary({ items: "nope" }), {});
});

test("four labelled metrics, views and clicks shown side by side and never added", () => {
  assert.deepEqual(Object.keys(METRIC_LABELS), ["viewsClicks", "addToCart", "incompleteOrders", "ordered"]);
  assert.equal(METRIC_LABELS.viewsClicks.label, "Views / Clicks");
  assert.equal(METRIC_LABELS.incompleteOrders.label, "Incomplete Orders");
  const c = metricCells({ views: 1200, clicks: 30, addToCart: 7, incompleteOrders: 2, orders: 5 });
  assert.deepEqual(c, { viewsClicks: "1,200 / 30", addToCart: "7", incompleteOrders: "2", ordered: "5" });
  assert.deepEqual(metricCells(undefined), { viewsClicks: "0 / 0", addToCart: "0", incompleteOrders: "0", ordered: "0" });
  for (const m of Object.values(METRIC_LABELS)) assert.ok(m.tip.length > 20);
});

test("page ids: unique, valid, sorted (stable cache key); batches respect the backend limit", () => {
  assert.deepEqual(pageProductIds([{ id: "b" }, { id: "a" }, { id: "b" }, { id: "bad id!" }, {}, null, { id: 5 }]), ["a", "b"]);
  assert.deepEqual(pageProductIds(undefined), []);
  const ids = Array.from({ length: 250 }, (_, i) => `p${i}`);
  const batches = chunkIds(ids);
  assert.equal(SUMMARY_BATCH_SIZE, 100);
  assert.deepEqual(batches.map((b) => b.length), [100, 100, 50]);
  assert.deepEqual(chunkIds(["a"]).length, 1);
});

test("the same set of rows (any order) shares one cache key; a different page/search/filter/sort result never does", () => {
  const key = (rows) => pageProductIds(rows).join(",");
  assert.equal(key([{ id: "a" }, { id: "b" }]), key([{ id: "b" }, { id: "a" }]));
  assert.notEqual(key([{ id: "a" }, { id: "b" }]), key([{ id: "c" }, { id: "d" }]));
});

test("permission gate", () => {
  assert.equal(analyticsAllowed((k) => k === "product_analytics.view"), true);
  assert.equal(analyticsAllowed(() => false), false);
  assert.equal(analyticsAllowed((k) => k === "products.update"), false);
});

// ---------------------------------------------------------------- event payload + guard
test("payload: ids, event type, anonymous session; variation only for add-to-cart; invalid input is dropped", () => {
  assert.deepEqual(buildProductEvent({ type: "ADD_TO_CART", productId: "p1", productVariationId: "v1" }, SID), {
    type: "ADD_TO_CART", productId: "p1", productVariationId: "v1", sessionId: SID,
  });
  assert.deepEqual(buildProductEvent({ type: "VIEW", productId: "p1", productVariationId: "v1" }, SID), { type: "VIEW", productId: "p1", sessionId: SID });
  assert.deepEqual(buildProductEvent({ type: "CLICK", productId: "p1" }, SID), { type: "CLICK", productId: "p1", sessionId: SID });
  assert.equal(buildProductEvent({ type: "VIEW", productId: "" }, SID), null);
  assert.equal(buildProductEvent({ type: "VIEW", productId: "a b" }, SID), null);
  assert.equal(buildProductEvent({ type: "NOPE", productId: "p1" }, SID), null);
  assert.equal(buildProductEvent({ type: "VIEW", productId: "p1" }, "short"), null);
  assert.equal(buildProductEvent({ type: "ADD_TO_CART", productId: "p1", productVariationId: "bad id" }, SID), null);
  // no personal fields can ever be part of the payload
  assert.deepEqual(Object.keys(buildProductEvent({ type: "ADD_TO_CART", productId: "p1", productVariationId: "v1", email: "a@b.c" }, SID)).sort(), ["productId", "productVariationId", "sessionId", "type"]);
});

test("guard: rerenders / strict-mode double effects / repeated listeners send once per window; genuine later events pass", () => {
  let t = 1_000_000;
  const g = createProductEventGuard(() => t);
  const view = buildProductEvent({ type: "VIEW", productId: "p1" }, SID);
  assert.equal(g.shouldSend(view), true);
  assert.equal(g.shouldSend(view), false); // double effect
  t += 60_000;
  assert.equal(g.shouldSend(view), false); // still inside the 30 min window
  t += CLIENT_WINDOW_MS.VIEW;
  assert.equal(g.shouldSend(view), true); // a later visit counts again

  const click = buildProductEvent({ type: "CLICK", productId: "p1" }, SID);
  assert.equal(g.shouldSend(click), true);
  assert.equal(g.shouldSend(click), false); // repeated listener
  t += CLIENT_WINDOW_MS.CLICK;
  assert.equal(g.shouldSend(click), true);

  const add = (v) => buildProductEvent({ type: "ADD_TO_CART", productId: "p1", productVariationId: v }, SID);
  assert.equal(g.shouldSend(add("v1")), true);
  assert.equal(g.shouldSend(add("v1")), false); // double invocation
  assert.equal(g.shouldSend(add("v2")), true); // other variation is a different event
  t += CLIENT_WINDOW_MS.ADD_TO_CART;
  assert.equal(g.shouldSend(add("v1")), true); // genuine second add
  // different session / product are independent
  assert.equal(g.shouldSend(buildProductEvent({ type: "CLICK", productId: "p2" }, SID)), true);
  assert.equal(g.shouldSend(buildProductEvent({ type: "CLICK", productId: "p1" }, "another-session-id")), true);
});

test("client windows never exceed the server windows of MP14A", () => {
  assert.ok(CLIENT_WINDOW_MS.VIEW <= 30 * 60_000);
  assert.ok(CLIENT_WINDOW_MS.CLICK <= 10_000);
  assert.ok(CLIENT_WINDOW_MS.ADD_TO_CART <= 3_000);
});

// ---------------------------------------------------------------- sender (real module, faked browser)
test("tracker: nothing without consent; one beacon with consent; session id reused; never throws; retries not duplicated", async () => {
  const sent = [];
  const store = new Map();
  globalThis.window = { location: { pathname: "/products/x" } };
  globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  globalThis.Blob = class { constructor(parts, o) { this.parts = parts; this.type = o?.type; } };
  Object.defineProperty(globalThis, "navigator", { value: { sendBeacon: (url, blob) => (sent.push({ url, body: JSON.parse(blob.parts[0]) }), true) }, configurable: true });
  const tr = await import("../../src/lib/productEventTracker.ts");

  assert.equal(tr.trackProductClick("p1"), false); // consent unknown / false -> fail closed
  assert.equal(sent.length, 0);
  tr.setProductEventsAllowed(true);
  assert.equal(tr.trackProductClick("p1"), true);
  assert.equal(tr.trackProductClick("p1"), false); // duplicate listener
  assert.equal(tr.trackProductAddToCart("p1", "v9"), true);
  assert.equal(sent.length, 2);
  assert.equal(sent[0].url, "https://api.test/v1/analytics/product-event");
  assert.equal(sent[0].body.sessionId, sent[1].body.sessionId);
  assert.equal(sent[0].body.sessionId, store.get("pv_session_id")); // reuses the page-view session id
  assert.deepEqual({ ...sent[1].body, sessionId: "-" }, { type: "ADD_TO_CART", productId: "p1", productVariationId: "v9", sessionId: "-" });
  assert.equal(tr.trackProductClick(undefined), false);
  // explicit consent override (view hook passes its own decision)
  assert.equal(tr.trackProductEvent({ type: "VIEW", productId: "p7" }, false), false);
  assert.equal(tr.trackProductEvent({ type: "VIEW", productId: "p7" }, true), true);
  // revoked consent stops everything at once
  tr.setProductEventsAllowed(false);
  assert.equal(tr.trackProductAddToCart("p3", "v3"), false);
  // admin builder preview is not a visit
  tr.setProductEventsAllowed(true);
  globalThis.window.location.pathname = "/homepage-preview/x";
  assert.equal(tr.trackProductClick("p4"), false);
  // a throwing browser API never reaches the UI
  globalThis.window.location.pathname = "/";
  Object.defineProperty(globalThis, "navigator", { value: { sendBeacon: () => { throw new Error("boom"); } }, configurable: true });
  assert.doesNotThrow(() => tr.trackProductClick("p5"));
});

// ---------------------------------------------------------------- wiring (source contracts)
test("admin list: batch hook only, permission-gated, no per-product requests, not on other screens", () => {
  const idx = read("src/app/admin/products/_components/ProductsComp/index.tsx");
  assert.match(idx, /analyticsAllowed\(hasPermission\)/);
  assert.match(idx, /useProductAnalyticsSummary\(visibleIds, canViewAnalytics && !isLoading\)/);
  assert.match(idx, /analytics=\{analytics\}/);
  assert.match(idx, /canViewAnalytics && analyticsQuery\.isError/); // error + retry
  const hook = read("src/hooks/useProductAnalytics.ts");
  assert.match(hook, /queryKey: \["product-analytics", "summary", productIds\.join\(","\)\]/);
  assert.doesNotMatch(hook, /placeholderData|keepPreviousData/); // no stale counts from the previous page
  assert.match(hook, /enabled: enabled && productIds\.length > 0/);
  const svc = read("src/services/productAnalyticsService.ts");
  assert.match(svc, /endpoints\.analytics\.productsSummary/);
  assert.doesNotMatch(svc, /products\/\$\{|\/analytics\/products\/:/); // never the single-product route in a loop
  const table = read("src/app/admin/products/_components/ProductsComp/ProductTable.tsx");
  assert.equal((table.match(/analytics &&/g) ?? []).length, 2); // table row + mobile card, both gated by the prop
  // not added to unrelated screens
  for (const f of [
    "src/app/admin/products/_components/ShopComp/ShopProductsTab.tsx",
    "src/app/admin/products/_components/ShopComp/RelatedProductsTable.tsx",
    "src/app/admin/products/best-selling",
    "src/app/admin/dashboard",
    "src/app/admin/inventory",
  ]) {
    const files = f.endsWith(".tsx") ? [f] : [];
    for (const x of files) assert.doesNotMatch(read(x), /ProductAnalytics|product-analytics/);
  }
  const badges = read("src/app/admin/products/_components/ProductsComp/ProductAnalyticsBadges.tsx");
  assert.doesNotMatch(badges, /email|phone|customer|sessionId/i); // counts only
});

test("storefront: events fire only after the action succeeded, from the existing flows", () => {
  const qv = read("src/components/ui/QuickViewModal.tsx");
  assert.ok(qv.indexOf("toast.success(result.message);") < qv.indexOf("trackProductAddToCart(product?.id, selectedVariation?.id)"));
  assert.ok(qv.indexOf('result.status === "rejected"') < qv.lastIndexOf("trackProductAddToCart"));
  const card = read("src/hooks/useProductCardPurchase.ts");
  assert.match(card, /result\.status === "added" \|\| result\.status === "capped"\) \{[\s\S]*trackProductAddToCart\(/);
  const right = read("src/app/(pages)/products/[slug]/_components/ProductRight.tsx");
  assert.ok(right.indexOf("if (outcome.addedQuantity <= 0)") < right.indexOf("trackProductAddToCart(item.productId, item.productVariationId)"));
  const det = read("src/app/(pages)/products/[slug]/_components/index.tsx");
  assert.match(det, /useTrackProductView\(initialProduct\?\.id\)/);
  const view = read("src/hooks/useTrackProductView.ts");
  assert.match(view, /\[productId, allowed\]/); // effect deps: no rerender spam
  assert.match(view, /useAnalyticsConsent/);
  assert.match(read("src/components/common/PageViewTracker/index.tsx"), /setProductEventsAllowed\(allowed\)/);
  assert.match(read("src/components/common/ProductsCard/index.tsx"), /trackProductClick\(product\.id\)/);
  assert.match(read("src/components/Home/LiveProductTile.tsx"), /trackProductClick\(product\.id\)/);
  assert.match(read("src/components/Home/HomeShopShowcase.tsx"), /TrackedProductLink/);
  assert.match(read("src/components/common/Header/SearchBox.tsx"), /trackProductClick\(/);
});

test("page views are handled by the Phase 04 visitor tracker; product events keep the one session helper", () => {
  // PHASE 04: usePageViewTracker no longer posts its own beacon (it drives lib/visitorTracker.ts, tested in tests/p04), so the old
  // "beacon uses analyticsSession" contract was replaced. The product-event session helper itself is unchanged.
  const pv = read("src/hooks/usePageViewTracker.ts");
  assert.match(pv, /from "@\/lib\/visitorTracker"/);
  assert.doesNotMatch(pv, /sessionStorage/);
  assert.match(read("src/lib/analyticsSession.ts"), /"pv_session_id"/);
  assert.match(read("src/lib/productEventTracker.ts"), /from "@\/lib\/analyticsSession"/);
});
