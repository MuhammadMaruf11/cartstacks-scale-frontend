// Run: node --experimental-strip-types --test tests/p05d/pages-events.test.mjs   (Node 22+, no node_modules needed)
// PHASE 05D. REAL   = real pure library (src/lib/visitorTraffic.ts, 05D section + the 05B date library) on fixtures in the EXACT shape Phase 05A returns.
//            SOURCE = source-contract checks of the components / hooks / service. Components were NOT rendered (no node_modules / antd / jsdom
//                     here): rendering behaviour is covered through the pure view models the components render from. Responsive layout is
//                     checked as source (Tailwind classes), not pixels.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../../src/lib/visitorTraffic.ts";
import * as V from "../../src/lib/visitorAnalytics.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
const NOW = new Date("2027-03-10T15:30:00Z");

const base = (over = {}) => ({
  success: true,
  range: { preset: "last_7_days", from: "2027-03-03T18:00:00.000Z", to: "2027-03-10T18:00:00.000Z", fromDate: "2027-03-04", toDate: "2027-03-10", days: 7, clamped: false, timezone: "Asia/Dhaka", utcOffset: "+06:00" },
  status: "ok",
  meta: { source: "analytics_*", trackingEnabled: true, trackingStartedAt: "2027-02-01T04:00:00.000Z", legacy: { included: false, pageViewsBeforeTracking: 0 }, generatedAt: "2027-03-10T15:30:00.000Z" },
  ...over,
});
const wrap = (b) => ({ success: true, data: b });
const meta = (page = 1, total = 2, pageSize = 10) => ({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });

const popular = (over = {}) => base({ data: { items: [
  { path: "/", pageViews: 300, sessions: 180, avgActiveSeconds: 42.5, measuredViews: 250 },
  { path: "/products/blue-shirt", pageViews: 90, sessions: 60, avgActiveSeconds: null, measuredViews: 0 },
], ...meta() }, ...over });
const entry = (over = {}) => base({ data: { items: [
  { path: "/", sessions: 120, visitors: 90, avgSessionDurationSeconds: 187.5 }, { path: "/offers", sessions: 30, visitors: 25, avgSessionDurationSeconds: null },
], ...meta() }, ...over });

const eventTotals = (o = {}) => T.EVENT_TYPES.map((type) => ({ type, events: 0, sessions: 0, ...(o[type] ?? {}) }));
const events = (over = {}) => base({ data: {
  totals: eventTotals({ product_view: { events: 400, sessions: 150 }, product_click: { events: 120, sessions: 70 }, search: { events: 60, sessions: 40 }, add_to_cart: { events: 50, sessions: 30 }, checkout_started: { events: 20, sessions: 18 }, order_completed: { events: 7, sessions: 7 }, banner_click: { events: 15, sessions: 12 } }),
  orders: { completed: 7, clientReportedValue: 98765.4, ordersWithValue: 7 },
  funnel: { sessionsWithProductView: 150, sessionsWithAddToCart: 30, sessionsWithCheckoutStarted: 18, sessionsWithOrderCompleted: 7, checkoutToOrderRate: 0.3889 },
  topViewedProducts: [{ productId: "prod_abc123", name: "Blue Shirt", slug: "blue-shirt", events: 80, sessions: 50 }, { productId: "prod_deleted_000000000", name: null, slug: null, events: 5, sessions: 4 }],
  topClickedProducts: [{ productId: "prod_abc123", name: "Blue Shirt", slug: "blue-shirt", events: 30, sessions: 20 }],
  searchTerms: [{ term: "shirt", searches: 20, sessions: 15, noResultSearches: 0, avgResults: 12.4 }, { term: "unicorn", searches: 3, sessions: 3, noResultSearches: 3, avgResults: 0 }, { term: "zzz", searches: 1, sessions: 1, noResultSearches: 0, avgResults: null }],
  banners: [{ placement: "home_hero", bannerId: "bn_1", clicks: 10, sessions: 8 }, { placement: null, bannerId: null, clicks: 1, sessions: 1 }],
}, ...over });
const eventsNotStarted = () => base({ status: "tracking_not_started", data: { totals: [], orders: null, funnel: null, topViewedProducts: [], topClickedProducts: [], searchTerms: [], banners: [] }, meta: { trackingEnabled: true, trackingStartedAt: "2027-03-12T04:00:00.000Z", legacy: {} } });
const eventsNoData = () => events({ status: "no_data_in_range", data: { ...events().data, totals: eventTotals(), orders: { completed: 0, clientReportedValue: null, ordersWithValue: 0 }, funnel: { sessionsWithProductView: 0, sessionsWithAddToCart: 0, sessionsWithCheckoutStarted: 0, sessionsWithOrderCompleted: 0, checkoutToOrderRate: null }, topViewedProducts: [], topClickedProducts: [], searchTerms: [], banners: [] } });
const pagesNotStarted = () => base({ status: "tracking_not_started", data: { items: [], ...meta(1, 0) }, meta: { trackingEnabled: true, trackingStartedAt: "2027-03-12T04:00:00.000Z", legacy: {} } });

const pp = (b = popular()) => T.parsePopularPagesResponse(wrap(b));
const ep = (b = entry()) => T.parseEntryPagesResponse(wrap(b));
const ev = (b = events()) => T.parseEventsResponse(wrap(b));

describe("REAL: parsing keeps the exact 05A fields", () => {
  test("interceptor-wrapped and bare bodies parse the same", () => {
    assert.deepEqual(T.parsePopularPagesResponse(popular()), pp()); assert.deepEqual(T.parseEntryPagesResponse(entry()), ep()); assert.deepEqual(T.parseEventsResponse(events()), ev());
  });
  test("popular rows: pageViews, sessions, avgActiveSeconds (null stays null), measuredViews, and the page meta", () => {
    const r = pp();
    assert.deepEqual(r.items[0], { path: "/", pageViews: 300, sessions: 180, avgActiveSeconds: 42.5, measuredViews: 250 });
    assert.equal(r.items[1].avgActiveSeconds, null);
    assert.deepEqual(r.paging, { page: 1, pageSize: 10, total: 2, totalPages: 1 });
  });
  test("landing / exit rows: sessions and avgSessionDurationSeconds only (no visitor count carried)", () => {
    const r = ep(); assert.deepEqual(r.items[0], { path: "/", sessions: 120, avgSessionDurationSeconds: 187.5 }); assert.ok(!("visitors" in r.items[0]));
  });
  test("events: totals, distinct completed orders, funnel, products, terms, banners", () => {
    const r = ev();
    assert.equal(r.totals.length, 9); assert.equal(r.completedOrders, 7);
    assert.deepEqual(r.funnel, { sessionsWithProductView: 150, sessionsWithAddToCart: 30, sessionsWithCheckoutStarted: 18, sessionsWithOrderCompleted: 7, checkoutToOrderRate: 0.3889 });
    assert.equal(r.topViewedProducts[0].name, "Blue Shirt"); assert.equal(r.topViewedProducts[1].name, null);
    assert.equal(r.searchTerms[2].avgResults, null); assert.equal(r.banners[1].placement, null);
  });
  test("revenue is never carried: the browser-reported order value is dropped at parse time", () => {
    const json = JSON.stringify(ev());
    assert.ok(!/98765|clientReportedValue|ordersWithValue|revenue/i.test(json));
  });
  test("null / NaN / strings never become 0", () => {
    const r = T.parsePopularPagesResponse(popular({ data: { items: [{ path: "/x", pageViews: "5", sessions: NaN, avgActiveSeconds: undefined, measuredViews: null }], ...meta(1, 1) } }));
    assert.deepEqual(r.items[0], { path: "/x", pageViews: null, sessions: null, avgActiveSeconds: null, measuredViews: null });
  });
  test("unusable responses throw (the card shows its error state with Retry)", () => {
    for (const bad of [null, {}, wrap({ ...popular(), status: "weird" }), wrap({ ...popular(), data: { items: "x" } })]) assert.throws(() => T.parsePopularPagesResponse(bad));
    assert.throws(() => T.parseEntryPagesResponse(wrap({ ...entry(), data: {} })));
    for (const bad of [null, wrap({ ...events(), data: { ...events().data, totals: {} } }), wrap({ ...events(), data: { ...events().data, banners: null } })]) assert.throws(() => T.parseEventsResponse(bad));
  });
  test("unavailable events (tracking_not_started) parse: totals [], no orders, no funnel", () => {
    const r = ev(eventsNotStarted()); assert.deepEqual([r.totals.length, r.completedOrders, r.funnel], [0, null, null]);
  });
});

describe("REAL: safe, readable page paths", () => {
  test("plain paths are unchanged", () => {
    assert.deepEqual(T.displayPath("/products/blue-shirt"), { text: "/products/blue-shirt", full: "/products/blue-shirt" }); assert.equal(T.displayPath("/").text, "/");
  });
  test("query strings and fragments are never shown", () => {
    assert.equal(T.displayPath("/search?q=jane%40example.com&token=abc").text, "/search");
    assert.equal(T.displayPath("/checkout#session=xyz").text, "/checkout");
    assert.ok(!T.displayPath("/p?utm_source=a&email=a@b.co").full.includes("?"));
  });
  test("a full URL is reduced to its path (no host)", () => {
    assert.equal(T.displayPath("https://shop.example.com/offers?x=1").text, "/offers");
  });
  test("token-like / long-id / e-mail segments are hidden", () => {
    assert.equal(T.displayPath("/reset-password/9f86d081884c7d659a2feaa0c55ad015a3bf4f1b").text, "/reset-password/:id");
    assert.equal(T.displayPath("/order/confirmation/aB3dE5gH7jK9mN1pQ3sT5vX7z").text, "/order/confirmation/:id");
    assert.equal(T.displayPath("/verify/jane@example.com").text, "/verify/:id");
  });
  test("normal long slugs (words and hyphens) are kept", () => {
    assert.equal(T.displayPath("/products/premium-cotton-oversized-t-shirt-black").text, "/products/premium-cotton-oversized-t-shirt-black");
  });
  test("very long paths are shortened for the cell, the full safe path stays for the tooltip", () => {
    const long = `/${"category-name/".repeat(10)}end`; const d = T.displayPath(long);
    assert.ok(d.text.length <= 70 && d.text.endsWith("…")); assert.equal(d.full, long);
  });
  test("empty / null path -> '(unknown)'; a path without a slash gets one", () => {
    assert.equal(T.displayPath("").text, "(unknown)"); assert.equal(T.displayPath(null).text, "(unknown)"); assert.equal(T.displayPath("?only=query").text, "(unknown)"); assert.equal(T.displayPath("about").text, "/about");
  });
  test("search terms: shortened; contact-looking text hidden", () => {
    assert.equal(T.safeText("blue shirt"), "blue shirt"); assert.match(T.safeText("jane@example.com"), /hidden/); assert.match(T.safeText("call 01712 345 678"), /hidden/);
    assert.ok(T.safeText("x".repeat(100)).length <= 60); assert.equal(T.safeText("  "), "(empty)");
  });
});

describe("REAL: popular, landing and exit page rendering", () => {
  test("popular: page, page views, sessions, average ACTIVE time", () => {
    const v = T.buildPopularPagesView(pp());
    assert.equal(v.state, "ready"); assert.equal(v.kind, "popular");
    assert.deepEqual(v.rows.map((r) => [r.path, r.pageViewsText, r.sessionsText, r.timeText]), [["/", "300", "180", "43s"], ["/products/blue-shirt", "90", "60", "—"]]);
    assert.match(v.rows[0].timeHint, /250 measured views/);
  });
  test("an unmeasured average is '—' with an explanation, NEVER '0s'", () => {
    const r = T.buildPopularPagesView(pp()).rows[1]; assert.equal(r.timeText, "—"); assert.match(r.timeHint, /Not measured/);
  });
  test("a real 0s average (measured) is shown as 0s; a real zero count as 0", () => {
    const v = T.buildPopularPagesView(pp(popular({ data: { items: [{ path: "/z", pageViews: 0, sessions: 0, avgActiveSeconds: 0, measuredViews: 1 }], ...meta(1, 1) } })));
    assert.deepEqual([v.rows[0].pageViewsText, v.rows[0].sessionsText, v.rows[0].timeText], ["0", "0", "0s"]); assert.match(v.rows[0].timeHint, /1 measured view$/);
  });
  test("landing and exit: sessions + average SESSION duration, no page-views column", () => {
    for (const kind of ["landing", "exit"]) {
      const v = T.buildEntryPagesView(ep(), kind);
      assert.equal(v.kind, kind); assert.deepEqual(v.rows.map((r) => [r.path, r.pageViewsText, r.sessionsText, r.timeText]), [["/", null, "120", "3m 08s"], ["/offers", null, "30", "—"]]);
      assert.match(v.rows[0].timeHint, /session/); assert.match(v.rows[1].timeHint, /Not measured/);
    }
  });
  test("rows never carry sensitive query data even if the API sent it", () => {
    const v = T.buildPopularPagesView(pp(popular({ data: { items: [{ path: "/cart?coupon=SECRET&email=a@b.co", pageViews: 1, sessions: 1, avgActiveSeconds: null, measuredViews: 0 }], ...meta(1, 1) } })));
    assert.equal(v.rows[0].path, "/cart"); assert.ok(!JSON.stringify(v).includes("SECRET"));
  });
  test("time formatting", () => { assert.deepEqual([0, 42, 187.5, 3905].map(T.formatSeconds), ["0s", "42s", "3m 08s", "1h 05m"]); assert.equal(T.formatSeconds(null), "—"); });
});

describe("REAL: pagination (the API's page / pageSize / total / totalPages)", () => {
  const items = (n) => Array.from({ length: n }, (_, i) => ({ path: `/p${i}`, pageViews: 1, sessions: 1, avgActiveSeconds: null, measuredViews: 0 }));
  test("middle page: range text and both buttons enabled", () => {
    const v = T.buildPopularPagesView(pp(popular({ data: { items: items(10), ...meta(2, 34) } })));
    assert.equal(v.pager.rangeText, "11–20 of 34"); assert.deepEqual([v.pager.hasPrev, v.pager.hasNext, v.pager.page, v.pager.totalPages], [true, true, 2, 4]);
  });
  test("last partial page; single page", () => {
    const last = T.buildPopularPagesView(pp(popular({ data: { items: items(4), ...meta(4, 34) } }))).pager; assert.equal(last.rangeText, "31–34 of 34"); assert.equal(last.hasNext, false);
    const one = T.buildPopularPagesView(pp()).pager; assert.deepEqual([one.hasPrev, one.hasNext, one.rangeText], [false, false, "1–2 of 2"]);
  });
  test("a page past the end is an empty PAGE (state stays ready, total kept), not 'no data'", () => {
    const v = T.buildPopularPagesView(pp(popular({ data: { items: [], ...meta(9, 34) } })));
    assert.equal(v.state, "ready"); assert.equal(v.rows.length, 0); assert.equal(v.pager.rangeText, "0 of 34"); assert.equal(v.pager.hasPrev, true);
  });
  test("pager shows the API's totals for landing / exit too", () => {
    assert.equal(T.buildEntryPagesView(ep(entry({ data: { items: [{ path: "/a", sessions: 1, visitors: 1, avgSessionDurationSeconds: 1 }], ...meta(3, 21) } })), "exit").pager.rangeText, "21–21 of 21");
  });
  test("request params: this list's page + pageSize 10 (within the DTO limit of 100), nothing unknown", () => {
    assert.deepEqual(T.pagesQueryParams({ preset: "last_7_days" }, 3), { preset: "last_7_days", page: "3", pageSize: "10" });
    assert.ok(T.PAGES_PAGE_SIZE <= 100);
    for (const bad of [0, -2, NaN, 1.9]) assert.ok(Number(T.pagesQueryParams({ preset: "today" }, bad).page) >= 1);
  });
  test("each list resets to page 1 when the date selection changes (shared helper)", () => {
    const key = JSON.stringify({ preset: "last_7_days" });
    assert.equal(T.referrerPageFor({ key, page: 4 }, key), 4); assert.equal(T.referrerPageFor({ key, page: 4 }, JSON.stringify({ preset: "today" })), 1);
  });
});

describe("REAL: event breakdown", () => {
  test("all nine event types in the API's order, with events and sessions", () => {
    const v = T.buildEventsView(ev());
    assert.deepEqual(v.breakdown.map((r) => r.label), ["Product views", "Product clicks", "Searches", "Category navigation", "Add to cart", "Remove from cart", "Checkout started", "Completed orders", "Banner clicks"]);
    assert.deepEqual(v.breakdown.slice(0, 2).map((r) => [r.eventsText, r.sessionsText]), [["400", "150"], ["120", "70"]]);
  });
  test("the required tiles: add to cart, checkout started, completed orders, product views and clicks, searches, banner clicks", () => {
    const v = T.buildEventsView(ev());
    assert.deepEqual(v.tiles.map((t) => [t.key, t.value]), [["add_to_cart", "50"], ["checkout_started", "20"], ["order_completed", "7"], ["product_view", "400"], ["product_click", "120"], ["search", "60"], ["banner_click", "15"]]);
    assert.match(v.tiles[0].hint, /30 sessions/);
  });
  test("zero events are real zeros (0), and their bar is empty", () => {
    const v = T.buildEventsView(ev());
    const row = v.breakdown.find((r) => r.type === "category_navigation"); assert.deepEqual([row.eventsText, row.sessionsText, row.barPct], ["0", "0", 0]);
  });
  test("bars are relative to the largest count of the same list; the biggest is 100", () => {
    const v = T.buildEventsView(ev()); assert.equal(v.breakdown[0].barPct, 100); assert.equal(v.breakdown[1].barPct, 30); assert.equal(T.relativeBar(5, 0), 0); assert.equal(T.relativeBar(null, 10), 0);
  });
  test("an event type the API adds later is kept, not dropped", () => {
    const body = events({ data: { ...events().data, totals: [...events().data.totals, { type: "wishlist_add", events: 3, sessions: 2 }] } });
    assert.ok(T.buildEventsView(ev(body)).breakdown.some((r) => r.label === "Wishlist add" && r.eventsText === "3"));
  });
  test("a type missing from a ready report is '—' (unavailable), never an invented 0", () => {
    const body = events({ data: { ...events().data, totals: events().data.totals.filter((t) => t.type !== "search") } });
    const row = T.buildEventsView(ev(body)).breakdown.find((r) => r.type === "search"); assert.deepEqual([row.eventsText, row.sessionsText], ["—", "—"]);
  });
});

describe("REAL: completed orders = distinct orders; no revenue", () => {
  test("shown from orders.completed with the 'distinct' explanation on both the tile and the breakdown", () => {
    const v = T.buildEventsView(ev());
    const tile = v.tiles.find((t) => t.key === "order_completed"); assert.equal(tile.value, "7"); assert.match(tile.hint, /Distinct orders/);
    assert.match(v.breakdown.find((r) => r.type === "order_completed").note, /Distinct orders.*counts once/);
  });
  test("the figure is the API's distinct count, not a sum of raw events (raw events could be higher)", () => {
    const body = events({ data: { ...events().data, totals: eventTotals({ order_completed: { events: 7, sessions: 9 } }), orders: { completed: 7, clientReportedValue: 1, ordersWithValue: 1 } } });
    assert.equal(T.buildEventsView(ev(body)).tiles.find((t) => t.key === "order_completed").value, "7");
  });
  test("zero completed orders is a real '0'", () => {
    const body = events({ data: { ...events().data, totals: eventTotals({ product_view: { events: 5, sessions: 2 } }), orders: { completed: 0, clientReportedValue: null, ordersWithValue: 0 } } });
    assert.equal(T.buildEventsView(ev(body)).tiles.find((t) => t.key === "order_completed").value, "0");
  });
  test("no revenue / money anywhere in the events view", () => {
    const json = JSON.stringify(T.buildEventsView(ev()));
    assert.ok(!/98765|revenue|৳|\$|BDT|clientReported/i.test(json));
  });
});

describe("REAL: funnel uses only metrics the API returned", () => {
  test("four session counts + the API's checkout-to-order rate", () => {
    const f = T.buildEventsView(ev()).funnel;
    assert.deepEqual(f.steps.map((s) => [s.label, s.sessionsText]), [["Viewed a product", "150"], ["Added to cart", "30"], ["Started checkout", "18"], ["Completed an order", "7"]]);
    assert.equal(f.rateText, "38.9%"); assert.match(f.rateHint, /from the API/);
  });
  test("step bars are a display scale of the counts (largest = 100); no other conversion rate is produced", () => {
    const f = T.buildEventsView(ev()).funnel;
    assert.deepEqual(f.steps.map((s) => s.barPct), [100, 20, 12, 4.7]);
    assert.deepEqual(Object.keys(f).sort(), ["rateHint", "rateLabel", "rateText", "steps"]);
  });
  test("checkoutToOrderRate null -> '—' with a reason, not 0%", () => {
    const body = events({ data: { ...events().data, funnel: { sessionsWithProductView: 10, sessionsWithAddToCart: 0, sessionsWithCheckoutStarted: 0, sessionsWithOrderCompleted: 0, checkoutToOrderRate: null } } });
    const f = T.buildEventsView(ev(body)).funnel; assert.equal(f.rateText, "—"); assert.match(f.rateHint, /no session started checkout/); assert.equal(f.steps[1].sessionsText, "0");
  });
  test("a rate of exactly 0 (checkouts, no orders) is '0.0%'", () => {
    const body = events({ data: { ...events().data, funnel: { sessionsWithProductView: 10, sessionsWithAddToCart: 5, sessionsWithCheckoutStarted: 4, sessionsWithOrderCompleted: 0, checkoutToOrderRate: 0 } } });
    assert.equal(T.buildEventsView(ev(body)).funnel.rateText, "0.0%");
  });
  test("all-zero steps draw no bars and no NaN", () => {
    const body = events({ data: { ...events().data, funnel: { sessionsWithProductView: 0, sessionsWithAddToCart: 0, sessionsWithCheckoutStarted: 0, sessionsWithOrderCompleted: 0, checkoutToOrderRate: null } } });
    const f = T.buildEventsView(ev(body)).funnel; assert.deepEqual(f.steps.map((s) => s.barPct), [0, 0, 0, 0]); assert.ok(!/NaN/.test(JSON.stringify(f)));
  });
  test("funnel null from the API -> no funnel view (the card says it is unavailable)", () => {
    assert.equal(T.buildEventsView(ev(events({ data: { ...events().data, funnel: null } }))).funnel, null);
  });
});

describe("REAL: products, search terms, banners", () => {
  test("products: name, short id, events, sessions; a missing name is labelled, not blank", () => {
    const v = T.buildEventsView(ev());
    assert.deepEqual(v.viewedProducts[0], { name: "Blue Shirt", idText: "prod_abc123", eventsText: "80", sessionsText: "50" });
    assert.equal(v.viewedProducts[1].name, "Product (name unavailable)"); assert.ok(v.viewedProducts[1].idText.endsWith("…")); assert.equal(v.clickedProducts.length, 1);
  });
  test("search terms: counts, no-result searches, average results ('—' when not reported, 0.0 when really 0)", () => {
    const v = T.buildEventsView(ev());
    assert.deepEqual(v.searchTerms.map((t) => [t.term, t.searchesText, t.noResultsText, t.avgResultsText]), [["shirt", "20", "0", "12.4"], ["unicorn", "3", "3", "0.0"], ["zzz", "1", "0", "—"]]);
  });
  test("search terms that look like contact details are hidden", () => {
    const body = events({ data: { ...events().data, searchTerms: [{ term: "me@mail.com", searches: 1, sessions: 1, noResultSearches: 0, avgResults: 1 }] } });
    assert.match(T.buildEventsView(ev(body)).searchTerms[0].term, /hidden/);
  });
  test("banners: placement + banner id + clicks + sessions; missing values are labelled", () => {
    const b = T.buildEventsView(ev()).banners;
    assert.deepEqual(b[0], { placement: "home_hero", bannerId: "bn_1", clicksText: "10", sessionsText: "8" }); assert.deepEqual([b[1].placement, b[1].bannerId], ["(not set)", "—"]);
  });
  test("empty lists while ready are empty arrays (the components show their own empty text)", () => {
    const v = T.buildEventsView(ev(events({ data: { ...events().data, topViewedProducts: [], topClickedProducts: [], searchTerms: [], banners: [] } })));
    assert.deepEqual([v.state, v.viewedProducts.length, v.clickedProducts.length, v.searchTerms.length, v.banners.length], ["ready", 0, 0, 0, 0]);
  });
  test("no visitor / session / user identifiers in any view", () => {
    const json = JSON.stringify([T.buildEventsView(ev()), T.buildPopularPagesView(pp()), T.buildEntryPagesView(ep(), "landing")]);
    assert.ok(!/visitorKey|sessionKey|visitorId|sessionId|userId|ipAddress|userAgent/i.test(json));
  });
});

describe("REAL: tracking statuses", () => {
  test("tracking_not_started: unavailable (not zero) warning with the Dhaka start date; no rows, tiles or funnel", () => {
    for (const v of [T.buildPopularPagesView(pp(pagesNotStarted())), T.buildEntryPagesView(ep(pagesNotStarted()), "exit"), T.buildEventsView(ev(eventsNotStarted()))]) {
      assert.equal(v.state, "unavailable"); assert.equal(v.message.kind, "warning"); assert.match(v.message.description, /not zero/); assert.match(v.message.description, /12 Mar 2027/);
    }
    const e = T.buildEventsView(ev(eventsNotStarted())); assert.deepEqual([e.tiles.length, e.breakdown.length, e.funnel, e.banners.length], [0, 0, null, 0]);
    assert.equal(T.buildPopularPagesView(pp(pagesNotStarted())).rows.length, 0);
  });
  test("tracking_not_started never produces '0' counts or '0.0%'", () => {
    const json = JSON.stringify([T.buildEventsView(ev(eventsNotStarted())), T.buildPopularPagesView(pp(pagesNotStarted()))]);
    assert.ok(!/"0"|0\.0%|NaN/.test(json));
  });
  test("no_data_in_range: tracked, so a real-zero info message and no tables", () => {
    const v = T.buildEventsView(ev(eventsNoData())); assert.equal(v.state, "empty"); assert.equal(v.message.kind, "info"); assert.match(v.message.description, /real zero/);
    assert.deepEqual([v.tiles.length, v.breakdown.length, v.funnel], [0, 0, null]);
    const p = T.buildPopularPagesView(pp(popular({ status: "no_data_in_range", data: { items: [], ...meta(1, 0) } }))); assert.equal(p.state, "empty"); assert.equal(p.rows.length, 0);
  });
  test("partial_range: data IS shown with a note that earlier days are missing, not zero", () => {
    const m = { trackingEnabled: true, trackingStartedAt: "2027-03-07T20:00:00.000Z", legacy: {} };
    const v = T.buildEventsView(ev(events({ status: "partial_range", meta: m })));
    assert.equal(v.state, "ready"); assert.equal(v.breakdown.length, 9); assert.match(v.message.description, /8 Mar 2027/); assert.match(v.message.description, /missing, not zero/);
    assert.equal(T.buildPopularPagesView(pp(popular({ status: "partial_range", meta: m }))).rows.length, 2);
    assert.equal(T.buildEntryPagesView(ep(entry({ status: "partial_range", meta: m })), "landing").state, "ready");
  });
  test("ok: no message", () => { assert.equal(T.buildEventsView(ev()).message, null); assert.equal(T.buildPopularPagesView(pp()).message, null); });
});

describe("REAL: shared date filter drives pages and events", () => {
  const sels = [{ preset: "today" }, { preset: "yesterday" }, { preset: "last_7_days" }, { preset: "last_30_days" }, { preset: "last_90_days" }, { preset: "custom", from: "2027-03-01", to: "2027-03-05" }];
  test("page and event requests carry exactly the overview's date params", () => {
    for (const sel of sels) {
      const date = V.buildOverviewParams(sel, NOW), p = T.pagesQueryParams(date, 1), e = T.eventsQueryParams(date);
      for (const k of Object.keys(date)) { assert.equal(p[k], date[k]); assert.equal(e[k], date[k]); }
    }
  });
  test("another date selection = another request for every list (the query keys change, so all data is re-fetched)", () => {
    const k = (sel) => JSON.stringify([T.pagesQueryParams(V.buildOverviewParams(sel, NOW), 1), T.eventsQueryParams(V.buildOverviewParams(sel, NOW))]);
    assert.equal(new Set(sels.map(k)).size, sels.length);
  });
  test("events query: date params + limit 10 (within the DTO limit of 50)", () => {
    assert.deepEqual(T.eventsQueryParams({ preset: "today" }), { preset: "today", limit: "10" }); assert.ok(T.TOP_LIMIT <= 50);
  });
  test("an invalid / incomplete custom range sends nothing (idle, no stale numbers)", () => {
    const date = V.buildOverviewParams({ preset: "custom", from: "2027-03-05", to: "2027-03-01" }, NOW);
    assert.equal(date, null); assert.equal(T.pagesQueryParams(date, 1), null); assert.equal(T.eventsQueryParams(date), null);
  });
  test("Asia/Dhaka reporting dates", () => { assert.equal(V.REPORT_TIMEZONE, "Asia/Dhaka"); });
});

describe("SOURCE: wiring, permission, states, responsive, scope", () => {
  const dir = "src/app/admin/visitor-analytics/_components/";
  const client = read(`${dir}VisitorAnalyticsClient.tsx`), card = read(`${dir}PageListCard.tsx`), pagesSec = read(`${dir}PageAnalyticsSection.tsx`), evSec = read(`${dir}EventAnalyticsSection.tsx`), pager = read(`${dir}Pager.tsx`);
  const svc = read("src/services/visitorAnalyticsService.ts"), hooks = read("src/hooks/useVisitorAnalytics.ts"), ep_ = read("src/lib/endpoints.ts");
  const ui = [card, pagesSec, evSec, pager].join("\n");

  test("exact 05A endpoints through the existing client; no new dependency", () => {
    assert.match(ep_, /visitorsPages: "\/v1\/analytics\/visitors\/pages"/); assert.match(ep_, /visitorsPagesLanding: "\/v1\/analytics\/visitors\/pages\/landing"/);
    assert.match(ep_, /visitorsPagesExit: "\/v1\/analytics\/visitors\/pages\/exit"/); assert.match(ep_, /visitorsEvents: "\/v1\/analytics\/visitors\/events"/);
    for (const k of ["visitorsPages", "visitorsPagesLanding", "visitorsPagesExit", "visitorsEvents"]) assert.match(svc, new RegExp(`endpoints\\.analytics\\.${k}\\b`));
    const deps = Object.keys(JSON.parse(read("package.json")).dependencies);
    for (const d of ["recharts", "chart.js", "d3", "victory", "@nivo/bar"]) assert.ok(!deps.includes(d), d);
    assert.ok(!/from "(recharts|chart\.js|d3)/.test(ui));
  });
  test("all sections share the overview's date params; one date change refreshes pages, events, traffic, audience", () => {
    for (const s of ["PageAnalyticsSection", "EventAnalyticsSection"]) assert.match(client, new RegExp(`<${s} params=\\{params\\} enabled=\\{!accessLoading && canView\\} />`));
    assert.match(client, /const params = useMemo\(\(\) => buildOverviewParams\(sel\), \[sel\]\)/); assert.match(client, /invalidateQueries\(\{ queryKey: \[VISITOR_ANALYTICS_KEY\] \}\)/);
    assert.match(pagesSec, /<PageListCard kind="popular" params=\{params\}/); assert.match(pagesSec, /kind="landing"/); assert.match(pagesSec, /kind="exit"/);
    assert.match(hooks, /queryKey: \[VISITOR_ANALYTICS_KEY, "pages", kind, query\]/); assert.match(hooks, /queryKey: \[VISITOR_ANALYTICS_KEY, "events", query\]/);
    assert.match(hooks, /pagesQueryParams\(params, page\)/); assert.match(hooks, /eventsQueryParams\(params\)/);
  });
  test("permission protection kept: sections mount only inside the canView branch; hooks fire only when enabled", () => {
    assert.match(client, /if \(!canView\)[\s\S]*don't have permission/); assert.ok(client.indexOf("if (!canView)") < client.indexOf("<PageAnalyticsSection"));
    assert.equal((hooks.match(/enabled: enabled && query !== null/g) ?? []).length, 4, "traffic, audience, pages, events (the 05B overview hook guards on params)");
    assert.match(hooks, /staleTime: 60_000/); assert.match(hooks, /status >= 400 && status < 500/);
  });
  test("each page list has its own loading, error + Retry, refreshing state and its own page; events use the shared frame", () => {
    assert.match(card, /Skeleton/); assert.match(card, /q\.isError/); assert.match(card, /Retry/); assert.match(card, /onClick=\{\(\) => q\.refetch\(\)\}/); assert.match(card, /status === 403/);
    assert.match(card, /q\.isPlaceholderData/); assert.match(card, /aria-busy/); assert.match(card, /params === null \? undefined : q\.data/); assert.match(card, /referrerPageFor\(pageState, key\)/);
    assert.match(evSec, /<SectionFrame/); assert.match(evSec, /onRetry=\{\(\) => q\.refetch\(\)\}/); assert.match(evSec, /params === null \? undefined : q\.data/); assert.match(evSec, /view\.state === "ready"/);
  });
  test("empty states exist for every list; status messages are rendered from the view models", () => {
    assert.match(card, /Empty/); assert.match(card, /view\.state !== "ready" && view\.message/);
    for (const t of ["No product views", "No product clicks", "No searches", "No banner clicks"]) assert.match(evSec, new RegExp(t));
  });
  test("pagination UI: labelled Previous/Next, disabled at the ends and while loading", () => {
    assert.match(pager, /Previous \$\{label\}/); assert.match(pager, /Next \$\{label\}/); assert.match(pager, /!pager\.hasPrev \|\| busy/); assert.match(pager, /!pager\.hasNext \|\| busy/);
    assert.match(card, /<Pager pager=\{view\.pager\} busy=\{q\.isFetching\}/);
  });
  test("responsive: grids collapse to one column; every table scrolls inside its own container; long text wraps", () => {
    assert.match(pagesSec, /grid grid-cols-1 gap-3 lg:grid-cols-2/); assert.equal((evSec.match(/grid grid-cols-1 gap-3 lg:grid-cols-2/g) ?? []).length, 3);
    assert.match(card, /overflow-x-auto/); assert.match(evSec, /overflow-x-auto/); assert.match(card, /break-all/); assert.match(evSec, /break-words/);
  });
  test("accessibility: captions, scoped headers, labelled bars, section heading", () => {
    assert.match(card, /<caption className="sr-only">/); assert.match(card, /scope="col"/); assert.match(card, /scope="row"/); assert.match(evSec, /<caption className="sr-only">/);
    assert.match(evSec, /role="img"/); assert.match(pagesSec, /aria-labelledby="page-analytics-title"/);
  });
  test("the page paths rendered come from displayPath (sanitised), search text from safeText; the full path is only a tooltip of the safe path", () => {
    assert.match(read("src/lib/visitorTraffic.ts"), /displayPath\(r\.path\)/); assert.match(card, /title=\{r\.fullPath\}/); assert.match(card, /\{r\.path\}/);
  });
  test("no revenue anywhere in 05D code; the order value field is not referenced", () => {
    const c = code(ui + svc + hooks);
    assert.ok(!/clientReportedValue|ordersWithValue|currency|toFixed\(2\)|৳/i.test(c)); // (the funnel note may SAY revenue lives in Orders; no value is rendered)
    const lib = code(read("src/lib/visitorTraffic.ts")); const d = lib.slice(lib.indexOf("export const PAGES_PAGE_SIZE"));
    assert.ok(d.length > 1000); assert.ok(!/clientReportedValue|ordersWithValue/.test(d), "the order value is not parsed or referenced");
  });
  test("the components do no analytics arithmetic", () => {
    const c = code(ui); assert.ok(!/\.reduce\(/.test(c)); assert.ok(!/Math\.(round|floor|ceil)|parseFloat|\s\/\s\d|\*\s100/.test(c));
  });
  test("privacy: no visitor / session / user ids, IPs, user agents or fingerprints rendered or requested", () => {
    assert.ok(!/visitorKey|sessionKey|visitorId|sessionId|userId|ipAddress|userAgent|user-agent|fingerprint/i.test(code(ui + svc + hooks)));
  });
  test("scope: no PDF/spreadsheet dependency (05E export is CSV); Phase 04 tracking files untouched; earlier sections still mounted", () => {
    assert.ok(!/jspdf|xlsx/i.test(code(ui + svc + hooks + read("src/lib/visitorTraffic.ts")))); // 05E export is plain CSV: no new dependency
    for (const f of ["src/lib/visitorTracker.ts", "src/lib/visitorTrackingCore.ts", "src/hooks/usePageViewTracker.ts"]) assert.ok(!/visitorTraffic|visitorAnalytics|visitor-analytics/.test(read(f)), f);
    assert.match(client, /<TrafficSourcesSection/); assert.match(client, /<AudienceSection/);
  });
});
