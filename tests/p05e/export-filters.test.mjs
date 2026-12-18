// Run: node --experimental-strip-types --test tests/p05e/export-filters.test.mjs   (Node 22+, no node_modules needed)
// PHASE 05E. REAL   = the real pure libraries (src/lib/visitorAnalytics.ts, src/lib/visitorTraffic.ts, src/lib/csvDownload.ts) run against a FAKE API that
//                     returns fixtures in the exact shape Phase 05A produces (paging included).
//            SOURCE = source-contract checks of components / hooks. Components were NOT rendered (no node_modules / antd / jsdom in this environment);
//                     responsive behaviour is checked as Tailwind classes in the source, never as pixels.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as V from "../../src/lib/visitorAnalytics.ts";
import * as T from "../../src/lib/visitorTraffic.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
const C = "src/app/admin/visitor-analytics/_components/";
const NOW = new Date("2027-03-10T15:30:00Z"); // = 10 Mar 2027 21:30 in Asia/Dhaka

// ------------------------------------------------------------------ fixtures (exact 05A shapes)
const RANGE = { preset: "last_7_days", from: "2027-03-03T18:00:00.000Z", to: "2027-03-10T18:00:00.000Z", fromDate: "2027-03-04", toDate: "2027-03-10", days: 7, clamped: false, timezone: "Asia/Dhaka", utcOffset: "+06:00" };
const META = { source: "analytics_*", trackingEnabled: true, trackingStartedAt: "2027-02-01T04:00:00.000Z", legacy: { included: false, pageViewsBeforeTracking: 0 }, generatedAt: "2027-03-10T15:30:00.000Z" };
const env = (data, over = {}) => ({ success: true, range: { ...RANGE, ...(over.range ?? {}) }, status: over.status ?? "ok", data, meta: META });
const pg = (page, total, pageSize = 100) => ({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });

const overviewBody = (over) => env({ totals: { visitors: 10, sessions: 12, pageViews: 40, newVisitors: 4, returningVisitors: 6, avgSessionDurationSeconds: 61, pagesPerSession: 3.3 },
  daily: [{ date: "2027-03-04", sessions: null, visitors: null, pageViews: null }, { date: "2027-03-05", sessions: 5, visitors: 4, pageViews: 20 }, { date: "2027-03-06", sessions: 0, visitors: 0, pageViews: 0 }] }, over);
const trafficBody = (page = 1, total = 3, over = {}, extra = {}) => env({ totalSessions: 100,
  channels: [{ key: "direct", sessions: 60, visitors: 50, share: 0.6 }, { key: "organic", sessions: 30, visitors: 25, share: 0.3 }, { key: "referral", sessions: 10, visitors: 9, share: 0.1 }, { key: "campaign", sessions: 0, visitors: 0, share: 0 }],
  referrerDomains: { items: (extra.domains ?? [{ domain: "google.com", sessions: 30, visitors: 25, share: 0.3 }, { domain: "=cmd|' /C calc'!A0", sessions: 5, visitors: 5, share: 0.05 }, { domain: "a,\"b\".example", sessions: 2, visitors: 2, share: 0.02 }]), ...pg(page, total) },
  campaigns: extra.campaigns ?? [{ source: "newsletter", medium: "email", campaign: "spring", sessions: 8, visitors: 7 }, { source: null, medium: null, campaign: null, sessions: 2, visitors: 2 }] }, over);
const audienceBody = (over, countries) => env({ totalSessions: 100, devices: [{ key: "mobile", sessions: 70, visitors: 60, share: 0.7 }, { key: "desktop", sessions: 30, visitors: 28, share: 0.3 }, { key: "tablet", sessions: 0, visitors: 0, share: 0 }],
  browsers: [{ key: "Chrome", sessions: 80, visitors: 70, share: 0.8 }], operatingSystems: [{ key: "android", sessions: 60, visitors: 50, share: 0.6 }],
  countries: countries ?? { available: true, items: [{ country: "BD", sessions: 90, visitors: 80, share: 0.9 }], unknownSessions: 10 } }, over);
const popularBody = (items, page, total, over) => env({ items, ...pg(page, total) }, over);
const entryBody = (items, page, total, over) => env({ items, ...pg(page, total) }, over);
const eventsBody = (over) => env({ totals: T.EVENT_TYPES.map((type, i) => ({ type, events: type === "order_completed" ? 3 : 10 * (i + 1), sessions: i + 1 })), orders: { completed: 3, clientReportedValue: 999, ordersWithValue: 3 },
  funnel: { sessionsWithProductView: 9, sessionsWithAddToCart: 5, sessionsWithCheckoutStarted: 4, sessionsWithOrderCompleted: 3, checkoutToOrderRate: 0.75 },
  topViewedProducts: [{ productId: "p-secret-1", name: "Blue shirt", slug: "blue", events: 5, sessions: 4 }], topClickedProducts: [], searchTerms: [{ term: "private term", searches: 1, sessions: 1, noResultSearches: 0, avgResults: 2 }], banners: [] }, over);

/** a fake of the service: records every call, serves paged lists of `n` rows */
function fakeApi(o = {}) {
  const calls = [];
  const rec = (name, kind, params) => calls.push({ name, kind, params });
  const rows = (n, page, size, mk) => Array.from({ length: Math.max(0, Math.min(size, n - (page - 1) * size)) }, (_, i) => mk((page - 1) * size + i));
  const maybeFail = (name) => { if (o.fail === name) throw o.error ?? Object.assign(new Error("boom"), { response: { status: 500, data: { message: "Internal error" } } }); };
  const rangeFor = (page) => (o.rangeChangeOnPage && page >= o.rangeChangeOnPage ? { toDate: "2027-03-11", fromDate: "2027-03-05" } : {});
  return {
    calls,
    overview: async (p) => { rec("overview", null, p); maybeFail("overview"); return V.parseOverviewResponse(o.overview ?? overviewBody()); },
    trafficSources: async (p) => { rec("traffic", null, p); maybeFail("traffic"); const n = o.domainTotal ?? 3, page = +p.page;
      const items = o.domainTotal === undefined ? undefined : rows(n, page, +p.pageSize, (i) => ({ domain: `site${i}.example`, sessions: 1, visitors: 1, share: 0.01 }));
      return T.parseTrafficResponse(o.traffic ?? trafficBody(page, n, { range: rangeFor(page) }, { domains: items, campaigns: o.campaigns })); },
    audience: async (p) => { rec("audience", null, p); maybeFail("audience"); return T.parseAudienceResponse(o.audience ?? audienceBody()); },
    popularPages: async (p) => { rec("popular", null, p); maybeFail("popular"); const page = +p.page, n = o.pageTotal ?? 2;
      return T.parsePopularPagesResponse(o.popular ?? popularBody(rows(n, page, +p.pageSize, (i) => ({ path: i === 0 ? "/reset-password/abcdef0123456789abcdef?token=SECRET#frag" : `/p/${i}`, pageViews: 100 - (i % 50), sessions: 10, avgActiveSeconds: i === 1 ? null : 12.34, measuredViews: i === 1 ? 0 : 5 })), page, n, { range: rangeFor(page) })); },
    entryPages: async (kind, p) => { rec("entry", kind, p); maybeFail(kind); const page = +p.page, n = o.pageTotal ?? 2;
      return T.parseEntryPagesResponse(o.entry ?? entryBody(rows(n, page, +p.pageSize, (i) => ({ path: `/${kind}/${i}`, sessions: 5, avgSessionDurationSeconds: 30.04 })), page, n, { range: rangeFor(page) })); },
    events: async (p) => { rec("events", null, p); maybeFail("events"); return T.parseEventsResponse(o.events ?? eventsBody()); },
  };
}
const DATES = { preset: "custom", from: "2027-03-01", to: "2027-03-07" };
const csvLines = (csv) => csv.replace(/^\uFEFF/, "").split("\r\n").filter((l) => l !== "");

// =================================================================================================================
describe("shared date filters", () => {
  test("six periods, default Last 7 days, Asia/Dhaka reporting days", () => {
    assert.deepEqual(V.PRESET_OPTIONS.map((o) => o.value), ["today", "yesterday", "last_7_days", "last_30_days", "last_90_days", "custom"]);
    assert.equal(V.DEFAULT_PRESET, "last_7_days"); assert.deepEqual(V.DEFAULT_SELECTION, { preset: "last_7_days" });
    assert.equal(V.REPORT_TIMEZONE, "Asia/Dhaka");
    assert.equal(V.dhakaToday(new Date("2027-03-10T19:00:00Z")), "2027-03-11"); // 01:00 Dhaka on the 11th
    assert.equal(V.dhakaToday(new Date("2027-03-10T17:59:00Z")), "2027-03-10");
  });
  test("every report derives its request from the SAME date params (preset or custom), and only adds its own paging / top-N", () => {
    for (const sel of [{ preset: "today" }, { preset: "yesterday" }, { preset: "last_7_days" }, { preset: "last_30_days" }, { preset: "last_90_days" }, { preset: "custom", from: "2027-03-01", to: "2027-03-07" }]) {
      const d = V.buildOverviewParams(sel, NOW);
      const reqs = [d, T.trafficQueryParams(d, 2), T.audienceQueryParams(d), T.pagesQueryParams(d, 3), T.eventsQueryParams(d), T.exportPageParams(d, 4), T.exportTopParams(d)];
      for (const r of reqs) for (const k of Object.keys(d)) assert.equal(r[k], d[k], `${sel.preset}: ${k}`);
      for (const r of reqs) assert.deepEqual(Object.keys(r).filter((k) => !["page", "pageSize", "limit"].includes(k)).sort(), Object.keys(d).sort());
    }
  });
  test("an invalid / incomplete custom range makes every request idle (null) - nothing is sent, nothing is exported", () => {
    const bad = V.buildOverviewParams({ preset: "custom", from: "2027-03-09", to: "2027-03-01" }, NOW);
    assert.equal(bad, null);
    for (const r of [T.trafficQueryParams(bad, 1), T.audienceQueryParams(bad), T.pagesQueryParams(bad, 1), T.eventsQueryParams(bad)]) assert.equal(r, null);
    assert.equal(V.buildOverviewParams({ preset: "custom" }, NOW), null);
  });
  test("SOURCE: one selection in the client feeds overview, all sections and export; no section builds its own dates", () => {
    const client = code(read(`${C}VisitorAnalyticsClient.tsx`));
    assert.match(client, /useState<DateSelection>\(DEFAULT_SELECTION\)/);
    assert.equal((client.match(/buildOverviewParams\(/g) ?? []).length, 1);
    for (const s of ["TrafficSourcesSection", "AudienceSection", "PageAnalyticsSection", "EventAnalyticsSection"]) assert.match(client, new RegExp(`<${s} params=\\{params\\}`));
    assert.match(client, /useVisitorExport\(params\)/);
    for (const f of ["TrafficSourcesSection", "AudienceSection", "PageAnalyticsSection", "PageListCard", "EventAnalyticsSection"]) {
      const src = code(read(`${C}${f}.tsx`));
      assert.ok(!/buildOverviewParams|dhakaToday|useState<DateSelection>|preset:/.test(src), `${f} must not own a date range`);
    }
  });
  test("SOURCE: every section shows the period its data covers (from the API response), not the selection", () => {
    const frame = code(read(`${C}SectionFrame.tsx`)); assert.match(frame, /period && !refreshing/);
    for (const f of ["TrafficSourcesSection", "AudienceSection", "EventAnalyticsSection"]) assert.match(code(read(`${C}${f}.tsx`)), /period=\{report \? formatRange\(report\.range\) : null\}/);
    assert.match(code(read(`${C}PageListCard.tsx`)), /formatRange\(report\.range\)/);
  });
});

describe("custom date validation and reset", () => {
  test("validateCustomRange mirrors the API: missing, fake, <2024, reversed, future start, > 366 days", () => {
    const v = (a, b) => V.validateCustomRange(a, b, NOW);
    assert.match(v(undefined, "2027-03-01"), /start and an end/); assert.match(v("2027-03-01", undefined), /start and an end/);
    assert.match(v("2027-02-30", "2027-03-01"), /real calendar/); assert.match(v("2023-12-31", "2024-01-05"), /before 2024/);
    assert.match(v("2027-03-09", "2027-03-01"), /not be after/); assert.match(v("2027-03-11", "2027-03-12"), /future/);
    assert.equal(v("2027-03-10", "2027-03-10"), null); assert.equal(v("2024-01-01", "2024-12-31"), null); // 366 days (2024 is a leap year)
    assert.match(v("2024-01-01", "2025-01-01"), /at most 366/);
    assert.equal(V.MAX_RANGE_DAYS, 366);
  });
  test("picker rule: no future, no pre-2024, and the second day cannot exceed the 366-day maximum", () => {
    const ok = (d, a) => V.isDateSelectable(d, a, NOW);
    assert.equal(ok("2027-03-10"), true); assert.equal(ok("2027-03-11"), false); assert.equal(ok("2023-12-31"), false); assert.equal(ok("not-a-date"), false);
    assert.equal(ok("2025-03-10", "2025-03-10"), true);
    assert.equal(ok("2026-03-10", "2025-03-10"), true); // 366 days inclusive
    assert.equal(ok("2026-03-11", "2025-03-10"), false); // 367 days
    assert.equal(ok("2024-03-10", "2025-03-10"), true); assert.equal(ok("2024-03-09", "2025-03-10"), false); // same 366-day limit looking backwards
    assert.equal(ok("2025-01-01", undefined), true);
  });
  test("every picker-selectable pair passes validateCustomRange (one rule, two entry points)", () => {
    for (const [a, b] of [["2026-03-10", "2025-03-10"], ["2027-03-10", "2027-03-01"], ["2024-01-01", "2024-12-31"]]) {
      const [from, to] = a < b ? [a, b] : [b, a];
      assert.ok(V.isDateSelectable(a, b, NOW) && V.isDateSelectable(b, a, NOW)); assert.equal(V.validateCustomRange(from, to, NOW), null);
    }
  });
  test("reset returns to Last 7 days and is a no-op (disabled) when already there", () => {
    assert.equal(V.isDefaultSelection({ preset: "last_7_days" }), true);
    for (const sel of [{ preset: "today" }, { preset: "last_30_days" }, { preset: "custom", from: "2027-03-04", to: "2027-03-10" }]) assert.equal(V.isDefaultSelection(sel), false); // a custom 7-day range is NOT the default
    assert.deepEqual(V.buildOverviewParams(V.DEFAULT_SELECTION, NOW), { preset: "last_7_days" });
  });
  test("SOURCE: reset button wired to the default; picker uses the library rule; error is announced", () => {
    const f = code(read(`${C}DateRangeFilter.tsx`)), client = code(read(`${C}VisitorAnalyticsClient.tsx`));
    assert.match(f, /onClick=\{onReset\}/); assert.match(f, /disabled=\{isDefaultSelection\(value\)\}/); assert.match(f, /Reset filters/);
    assert.match(f, /isDateSelectable\(/); assert.match(f, /info\?\.from/); assert.match(f, /role="alert"/);
    assert.match(client, /resetFilters = useCallback\(\(\) => setSel\(DEFAULT_SELECTION\)/); assert.match(client, /onReset=\{resetFilters\}/);
  });
});

describe("export content, headers and date filtering", () => {
  test("CSV basics: BOM first, CRLF, quoting, no 0 for unknown, apostrophe guard against spreadsheet formulas, real numbers untouched", () => {
    assert.equal(T.csvCell(null), ""); assert.equal(T.csvCell(undefined), ""); assert.equal(T.csvCell(NaN), ""); assert.equal(T.csvCell(0), "0"); assert.equal(T.csvCell(-3.5), "-3.5");
    assert.equal(T.csvCell('a,"b"'), '"a,""b"""'); assert.equal(T.csvCell("line\nbreak"), '"line\nbreak"'); assert.equal(T.csvCell("বাংলা café"), "বাংলা café");
    for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"]) assert.ok(T.csvCell(bad).replace(/^"/, "").startsWith("'"), JSON.stringify(bad));
    const csv = T.toCsv({ headers: ["A", "B"], rows: [["x", 1], [null, 0]] });
    assert.ok(csv.startsWith("\uFEFFA,B\r\n")); assert.ok(csv.endsWith("\r\n")); assert.equal(csv, "\uFEFFA,B\r\nx,1\r\n,0\r\n"); assert.equal(T.toCsv({ headers: ["A"], rows: [] }, false), "A\r\n");
  });
  test("overview daily: clear headers, every day of the range, not-tracked days are empty cells (never 0), real zeros stay 0", async () => {
    const out = await T.buildExport("overview", DATES, fakeApi());
    assert.equal(out.kind, "file"); assert.deepEqual(csvLines(out.csv), ["Date (Asia/Dhaka),Visitors,Sessions,Page views,Tracking data", "2027-03-04,,,,Not tracked yet", "2027-03-05,4,5,20,Tracked", "2027-03-06,0,0,0,Tracked"]);
    assert.equal(out.rows, 3); assert.equal(out.complete, true);
  });
  test("traffic sources: channels + ALL referrer domains + campaigns; shares are percent; unset campaign fields are labelled", async () => {
    const out = await T.buildExport("traffic", DATES, fakeApi());
    const l = csvLines(out.csv);
    assert.equal(l[0], "Section,Name,Source,Medium,Sessions,Visitors,Share of all sessions (%)");
    assert.ok(l.includes("Channel,Direct,,,60,50,60")); assert.ok(l.includes("Channel,Campaign,,,0,0,0")); assert.ok(l.includes("Referring website,google.com,,,30,25,30"));
    assert.ok(l.includes("Campaign,spring,newsletter,email,8,7,8")); assert.ok(l.includes("Campaign,(not set),(not set),(not set),2,2,2"));
    assert.ok(l.some((x) => x.startsWith("Referring website,\"a,\"\"b\"\".example")), "comma + quote domain is quoted");
    assert.ok(l.some((x) => x.startsWith("Referring website,'=cmd")), "formula-looking domain is neutralised");
  });
  test("audience: device / browser / OS / country with an Unknown-country remainder; countries omitted when the API says unavailable", async () => {
    const l = csvLines((await T.buildExport("audience", DATES, fakeApi())).csv);
    assert.equal(l[0], "Dimension,Category,Sessions,Visitors,Share of all sessions (%)");
    for (const row of ["Device,Mobile,70,60,70", "Device,Tablet,0,0,0", "Browser,Chrome,80,70,80", "Operating system,Android,60,50,60", "Country,Bangladesh (BD),90,80,90", "Country,Unknown,10,,10"]) assert.ok(l.includes(row), row);
    const noCountry = csvLines((await T.buildExport("audience", DATES, fakeApi({ audience: audienceBody({}, { available: false, items: [], unknownSessions: 100 }) }))).csv);
    assert.ok(!noCountry.some((x) => x.startsWith("Country")));
  });
  test("popular / landing / exit pages: own headers; null averages are empty (not 0); paths are the SAFE form (no query, fragment or token)", async () => {
    const pop = csvLines((await T.buildExport("pages-popular", DATES, fakeApi())).csv);
    assert.equal(pop[0], "Page,Page views,Sessions,Avg. active time (seconds),Views with measured time");
    assert.equal(pop[1], "/reset-password/:id,100,10,12.3,5"); assert.equal(pop[2], "/p/1,99,10,,0");
    const land = csvLines((await T.buildExport("pages-landing", DATES, fakeApi())).csv), exit = csvLines((await T.buildExport("pages-exit", DATES, fakeApi())).csv);
    assert.equal(land[0], "Page,Sessions,Avg. session duration (seconds)"); assert.equal(land[1], "/landing/0,5,30"); assert.equal(exit[1], "/exit/0,5,30");
  });
  test("event breakdown: all nine event types with labels; completed orders are the distinct count and say so", async () => {
    const l = csvLines((await T.buildExport("events", DATES, fakeApi())).csv);
    assert.equal(l[0], "Event,Event count,Sessions with this event,Note"); assert.equal(l.length, 1 + 9);
    assert.ok(l.some((x) => x.startsWith("Completed orders,3,8,Distinct orders"))); assert.ok(l.includes("Product views,10,1,"));
  });
  test("date filtering: every request of every export carries the selected range; the file name carries the range the API resolved", async () => {
    for (const key of T.EXPORT_DATASETS.map((d) => d.key)) {
      const api = fakeApi(); const out = await T.buildExport(key, DATES, api);
      assert.ok(api.calls.length >= 1);
      for (const c of api.calls) { assert.equal(c.params.preset, "custom", key); assert.equal(c.params.from, "2027-03-01", key); assert.equal(c.params.to, "2027-03-07", key); }
      assert.match(out.filename, /^visitor-analytics_[a-z-]+_2027-03-04_to_2027-03-10\.csv$/); // fixture range (the API is the authority on the resolved range)
    }
    const api = fakeApi(); await T.buildExport("events", { preset: "yesterday" }, api); assert.deepEqual(api.calls[0].params, { preset: "yesterday", limit: "50" });
    assert.deepEqual(T.EXPORT_DATASETS.map((d) => d.key), ["overview", "traffic", "audience", "pages-popular", "pages-landing", "pages-exit", "events"]);
  });
  test("a clamped range is exported (and named) with the end date the API used", async () => {
    const out = await T.buildExport("overview", DATES, fakeApi({ overview: overviewBody({ range: { clamped: true, toDate: "2027-03-08" } }) }));
    assert.match(out.filename, /_to_2027-03-08\.csv$/);
  });
});

describe("pagination and completeness", () => {
  test("a multi-page list is exported in FULL: pageSize 100 pages 1..n, every row exactly once, marked complete", async () => {
    const api = fakeApi({ pageTotal: 250 }); const out = await T.buildExport("pages-popular", DATES, api);
    assert.equal(out.rows, 250); assert.equal(out.complete, true); assert.deepEqual(out.limitations, []); assert.ok(!/PARTIAL/.test(out.filename));
    assert.deepEqual(api.calls.map((c) => c.params.page), ["1", "2", "3"]); for (const c of api.calls) assert.equal(c.params.pageSize, "100");
    const paths = csvLines(out.csv).slice(1).map((r) => r.split(",")[0]); assert.equal(new Set(paths).size, 250);
  });
  test("referrer domains and landing / exit lists page the same way", async () => {
    const t = fakeApi({ domainTotal: 205 }); const out = await T.buildExport("traffic", DATES, t);
    assert.equal(csvLines(out.csv).filter((x) => x.startsWith("Referring website")).length, 205); assert.deepEqual(t.calls.map((c) => c.params.page), ["1", "2", "3"]); assert.equal(out.complete, true);
    for (const key of ["pages-landing", "pages-exit"]) { const api = fakeApi({ pageTotal: 101 }); const o = await T.buildExport(key, DATES, api); assert.equal(o.rows, 101); assert.equal(api.calls.length, 2); assert.equal(o.complete, true); }
  });
  test("exactly one page of exactly 100 rows is complete (no phantom second request)", async () => {
    const api = fakeApi({ pageTotal: 100 }); const out = await T.buildExport("pages-landing", DATES, api); assert.equal(api.calls.length, 1); assert.equal(out.rows, 100); assert.equal(out.complete, true);
  });
  test("a list longer than the API paging cap is PARTIAL: never page > 101 (offset <= 10000), flagged in the name, the limitations and the summary", async () => {
    assert.equal(T.EXPORT_MAX_PAGE, 101);
    const api = fakeApi({ pageTotal: 12_345 }); const out = await T.buildExport("pages-popular", DATES, api);
    assert.equal(out.complete, false); assert.equal(out.rows, 10_100); assert.match(out.filename, /_PARTIAL\.csv$/);
    assert.equal(Math.max(...api.calls.map((c) => +c.params.page)), 101); assert.ok((101 - 1) * 100 <= 10_000);
    assert.match(out.limitations[0], /12,345 rows/); assert.match(out.limitations[0], /10,100/); assert.match(out.limitations[0], /shorter date range/);
    const s = T.exportSummary(out); assert.equal(s.type, "warning"); assert.match(s.title, /^Partial export/); assert.ok(s.lines.some((x) => /NOT contain everything/.test(x))); assert.ok(!/complete/i.test(s.title));
  });
  test("short top-N lists that hit the API maximum (campaigns, countries) are PARTIAL; below it they are complete", async () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ source: "s", medium: "m", campaign: `c${i}`, sessions: 1, visitors: 1 }));
    const t = await T.buildExport("traffic", DATES, fakeApi({ campaigns: many })); assert.equal(t.complete, false); assert.match(t.filename, /PARTIAL/); assert.match(t.limitations[0], /at most 50/);
    const ok = await T.buildExport("traffic", DATES, fakeApi({ campaigns: many.slice(0, 49) })); assert.equal(ok.complete, true);
    const items = Array.from({ length: 50 }, (_, i) => ({ country: i < 26 ? String.fromCharCode(65 + i) + "A" : "B" + String.fromCharCode(65 + i - 26), sessions: 1, visitors: 1, share: 0.01 }));
    const a = await T.buildExport("audience", DATES, fakeApi({ audience: audienceBody({}, { available: true, items, unknownSessions: 0 }) })); assert.equal(a.complete, false); assert.match(a.limitations[0], /Countries/);
  });
  test("both partial reasons combine (long referrer list AND campaigns at the limit)", async () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ source: "s", medium: "m", campaign: `c${i}`, sessions: 1, visitors: 1 }));
    const out = await T.buildExport("traffic", DATES, fakeApi({ domainTotal: 20_000, campaigns: many })); assert.equal(out.limitations.length, 2); assert.equal(out.complete, false);
  });
  test("data that moved during the export (row count != API total) is reported, not hidden", async () => {
    const api = fakeApi({ pageTotal: 150 }); const orig = api.popularPages;
    api.popularPages = async (p) => { const r = await orig(p); if (+p.page === 2) r.items.pop(); return r; };
    const out = await T.buildExport("pages-popular", DATES, api); assert.equal(out.complete, false); assert.match(out.limitations[0], /changed while exporting/);
  });
  test("a reporting day that rolls over between pages aborts instead of writing a mixed-range file", async () => {
    await assert.rejects(() => T.buildExport("pages-popular", { preset: "today" }, fakeApi({ pageTotal: 250, rangeChangeOnPage: 2 })), (e) => e.name === "ExportRangeChangedError");
    assert.match(T.exportErrorMessage(new T.ExportRangeChangedError()).message, /Run the export again/);
  });
});

describe("empty exports and export errors", () => {
  test("tracking not started: nothing is downloaded, and the message says unavailable (not zero)", async () => {
    const un = (body) => ({ ...body, status: "tracking_not_started" });
    for (const [key, o] of [["overview", { overview: un(overviewBody()) }], ["traffic", { traffic: un(trafficBody(1, 0)) }], ["audience", { audience: un(audienceBody()) }], ["events", { events: un(eventsBody()) }],
      ["pages-popular", { popular: un(popularBody([], 1, 0)) }], ["pages-landing", { entry: un(entryBody([], 1, 0)) }], ["pages-exit", { entry: un(entryBody([], 1, 0)) }]]) {
      const out = await T.buildExport(key, DATES, fakeApi(o)); assert.equal(out.kind, "empty", key); assert.match(out.message, /not started/); assert.match(out.message, /not zero/);
    }
  });
  test("tracked but nobody visited: lists give a clear 'nothing to export'; the daily series still exports its real zeros", async () => {
    const none = (body) => ({ ...body, status: "no_data_in_range" });
    const t = await T.buildExport("traffic", DATES, fakeApi({ traffic: none(trafficBody(1, 0)) })); assert.equal(t.kind, "empty"); assert.match(t.message, /No visits were recorded/);
    const p = await T.buildExport("pages-popular", DATES, fakeApi({ popular: none(popularBody([], 1, 0)) })); assert.equal(p.kind, "empty");
    const o = await T.buildExport("overview", DATES, fakeApi({ overview: none(overviewBody()) })); assert.equal(o.kind, "file");
  });
  test("an ok status with zero rows is also an empty export, never a header-only file", async () => {
    const out = await T.buildExport("pages-exit", DATES, fakeApi({ entry: entryBody([], 1, 0) })); assert.equal(out.kind, "empty"); assert.match(out.message, /no rows/i);
  });
  test("errors propagate from the API; the user message is plain language per status and says whether retry makes sense", async () => {
    const mk = (status, message) => Object.assign(new Error("x"), { response: { status, data: { message } } });
    await assert.rejects(() => T.buildExport("events", DATES, fakeApi({ fail: "events", error: mk(503, "Choose a shorter date range.") })));
    await assert.rejects(() => T.buildExport("pages-popular", DATES, fakeApi({ fail: "popular" })));
    const m = T.exportErrorMessage;
    assert.deepEqual(m(mk(401)), { message: "Your session has expired. Sign in again, then export.", retryable: false });
    assert.deepEqual(m(mk(403)), { message: "You don't have permission to export visitor analytics.", retryable: false });
    assert.equal(m(mk(400, "the range may not exceed 366 days")).message, "the range may not exceed 366 days"); assert.equal(m(mk(400)).retryable, false);
    assert.match(m(mk(503, undefined)).message, /shorter date range/); assert.equal(m(mk(503)).retryable, true);
    assert.match(m(new Error("Network Error")).message, /could not reach the server/); assert.equal(m(new Error("Network Error")).retryable, true);
    assert.equal(m(mk(500, "Internal error")).retryable, true);
    assert.ok(!/axios|stack|TypeError|\[object/i.test(JSON.stringify([m(mk(500)), m(null), m(undefined)])));
  });
  test("a failure on a LATER page fails the whole export: no half-written file is returned", async () => {
    const api = fakeApi({ pageTotal: 250 }); const orig = api.popularPages; api.popularPages = async (p) => { if (+p.page === 3) throw Object.assign(new Error("x"), { response: { status: 503, data: {} } }); return orig(p); };
    await assert.rejects(() => T.buildExport("pages-popular", DATES, api));
  });
  test("a cancelled export stops requesting further pages", async () => {
    const api = fakeApi({ pageTotal: 500 }); const ctrl = new AbortController(); const orig = api.popularPages;
    api.popularPages = async (p, s) => { const r = await orig(p, s); if (+p.page === 2) ctrl.abort(); return r; };
    await assert.rejects(() => T.buildExport("pages-popular", DATES, api, ctrl.signal), (e) => e.name === "AbortError"); assert.equal(api.calls.length, 2);
  });
  test("SOURCE: the hook shows empty / error / done states, never saves a file for 'empty', ignores a cancelled run, and allows one export at a time", () => {
    const h = code(read("src/hooks/useVisitorExport.ts")), ui = code(read(`${C}ExportMenu.tsx`));
    assert.match(h, /out\.kind === "empty"/); assert.ok(h.lastIndexOf("saveCsvFile(") > h.indexOf('out.kind === "empty"')); assert.match(h, /busyKey !== null\) return/); assert.match(h, /ERR_CANCELED/); assert.match(h, /abort\(\)/);
    assert.match(ui, /Nothing to export/); assert.match(ui, /The CSV could not be created/); assert.match(ui, /Try again/); assert.match(ui, /notice\.retryable/); assert.match(ui, /dateParams === null/);
  });
  test("the saved file is UTF-8 with a BOM (bytes EF BB BF), and the object URL is released", async () => {
    const { saveCsvFile } = await import("../../src/lib/csvDownload.ts");
    const saved = {}; const orig = { document: globalThis.document, create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    globalThis.document = { createElement: () => ({ click() { saved.clicked = true; }, remove() {}, set href(v) { saved.href = v; }, set download(v) { saved.name = v; }, set rel(_) {} }), body: { appendChild() {} } };
    URL.createObjectURL = (b) => { saved.blob = b; return "blob:x"; }; URL.revokeObjectURL = (u) => { saved.revoked = u; };
    try {
      saveCsvFile("f.csv", T.toCsv({ headers: ["Café"], rows: [["বাংলা"]] }));
      assert.equal(saved.clicked, true); assert.equal(saved.name, "f.csv"); assert.match(saved.blob.type, /text\/csv;charset=utf-8/);
      const bytes = new Uint8Array(await saved.blob.arrayBuffer()); assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
      assert.ok(new TextDecoder().decode(bytes.slice(3)).includes("বাংলা"));
      await new Promise((r) => setTimeout(r, 1100)); assert.equal(saved.revoked, "blob:x");
    } finally { globalThis.document = orig.document; URL.createObjectURL = orig.create; URL.revokeObjectURL = orig.revoke; }
  });
});

describe("permission protection", () => {
  test("SOURCE: the export button is only rendered after the visitor_analytics.view gate; the hook only calls the existing view-protected endpoints", () => {
    const client = code(read(`${C}VisitorAnalyticsClient.tsx`));
    assert.match(read("src/hooks/useVisitorAnalyticsAccess.ts"), /hasPermission\("visitor_analytics\.view"\)/);
    assert.ok(client.indexOf("if (!canView)") > 0 && client.indexOf("<ExportButton") > client.indexOf("if (!canView)"));
    assert.ok(client.indexOf("<ExportNoticeAlert") > client.indexOf("if (!canView)"));
    const svc = read("src/services/visitorAnalyticsService.ts"); const used = [...svc.matchAll(/endpoints\.analytics\.(\w+)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(used)].sort(), ["visitorsAudience", "visitorsEvents", "visitorsOverview", "visitorsPages", "visitorsPagesExit", "visitorsPagesLanding", "visitorsTrafficSources"]);
    assert.ok(!/fetch\(|axios\.|new XMLHttpRequest/.test(code(read("src/hooks/useVisitorExport.ts")) + code(read("src/lib/csvDownload.ts"))), "export goes through the existing authenticated client only");
  });
  test("SOURCE: no new endpoint, route or permission was introduced for export; the sidebar / page still require visitor_analytics.view", () => {
    const ep = read("src/lib/endpoints.ts"); assert.ok(!/visitors\/export|visitorsExport|\/export\.csv/i.test(ep));
    const all = ["src/hooks/useVisitorExport.ts", `${C}ExportMenu.tsx`].map(read).join("\n");
    assert.ok(!/RequirePermissions|hasPermission\(\"visitor_analytics\.(?!view)/.test(all)); assert.ok(!/visitor_analytics\.export/.test(read("src/lib/visitorTraffic.ts") + all));
  });
});

describe("privacy-safe, aggregate-only exports", () => {
  const BANNED = /visitorKey|sessionKey|visitorId|sessionId|userId|customerId|ipAddress|userAgent|user-agent|fingerprint|email|phone/i;
  test("even if an API row carried identifiers, the export contains none of them (only whitelisted aggregate fields are parsed and written)", async () => {
    const dirty = (item) => ({ ...item, visitorId: "VISITOR-SECRET-1", sessionId: "SESSION-SECRET-1", userId: "USER-SECRET-1", ip: "203.0.113.9", userAgent: "Mozilla/5.0 SECRET-UA", email: "owner@example.com" });
    const api = fakeApi({
      popular: popularBody([dirty({ path: "/a", pageViews: 1, sessions: 1, avgActiveSeconds: 1, measuredViews: 1 })], 1, 1),
      entry: entryBody([dirty({ path: "/b", sessions: 1, avgSessionDurationSeconds: 1 })], 1, 1),
      traffic: trafficBody(1, 1, {}, { domains: [dirty({ domain: "x.example", sessions: 1, visitors: 1, share: 0.01 })], campaigns: [dirty({ source: "s", medium: "m", campaign: "c", sessions: 1, visitors: 1 })] }),
      audience: audienceBody(), events: eventsBody(),
    });
    for (const key of T.EXPORT_DATASETS.map((d) => d.key)) {
      const out = await T.buildExport(key, DATES, api); assert.equal(out.kind, "file", key);
      assert.ok(!/SECRET|203\.0\.113|owner@example|Mozilla/.test(out.csv), key);
    }
  });
  test("headers are aggregate-only: no identifier / personal column in any export; no search terms, product ids, banner ids or revenue", async () => {
    for (const key of T.EXPORT_DATASETS.map((d) => d.key)) {
      const out = await T.buildExport(key, DATES, fakeApi()); const header = csvLines(out.csv)[0];
      assert.ok(!BANNED.test(header), `${key}: ${header}`);
      assert.ok(!/private term|p-secret-1|Blue shirt|999/.test(out.csv), `${key}: events detail / revenue must not be exported`);
    }
  });
  test("page paths in a file are sanitised exactly like on screen (query string, fragment and token-like segments never leave the app)", async () => {
    const csv = (await T.buildExport("pages-popular", DATES, fakeApi())).csv; assert.ok(!/SECRET|abcdef0123456789|\?token|#frag/.test(csv)); assert.match(csv, /\/reset-password\/:id/);
  });
  test("every export is a list of aggregate rows: row counts equal dataset rows, and each numeric column holds counts / seconds / percentages only", async () => {
    const out = await T.buildExport("pages-popular", DATES, fakeApi({ pageTotal: 5 })); for (const line of csvLines(out.csv).slice(1)) { const cells = line.split(","); assert.equal(cells.length, 5); for (const c of cells.slice(1)) assert.ok(c === "" || /^-?\d+(\.\d+)?$/.test(c), c); }
  });
  test("SOURCE: the export code names no identifier fields, no third-party service, no PDF / spreadsheet package; Phase 04 tracking files are untouched", () => {
    const src = code(read("src/hooks/useVisitorExport.ts") + read(`${C}ExportMenu.tsx`) + read("src/lib/csvDownload.ts") + read("src/lib/visitorTraffic.ts").slice(read("src/lib/visitorTraffic.ts").indexOf("PHASE 05E")));
    assert.ok(!/visitorKey|sessionKey|visitorId|sessionId|userId|ipAddress|userAgent|user-agent|fingerprint|gtag|google-analytics|mixpanel|segment\.|jspdf|xlsx|papaparse/i.test(src));
    assert.ok(!/analytics\/visitors\/export/.test(src));
    const pkg = JSON.parse(read("package.json")); for (const dep of ["papaparse", "csv-stringify", "json2csv", "file-saver", "react-ga", "mixpanel-browser"]) assert.ok(!(dep in pkg.dependencies), dep);
    for (const f of ["src/lib/visitorTracker.ts", "src/lib/visitorTrackingCore.ts", "src/hooks/usePageViewTracker.ts"]) assert.ok(!/visitorTraffic|visitorAnalytics|visitor-analytics|visitorExport|csvDownload/.test(read(f)), f);
  });
});

describe("loading, empty, error and tracking-status states", () => {
  const frame = code(read(`${C}SectionFrame.tsx`));
  test("SOURCE: every report section has its own loading skeleton, error alert with Retry (not for 401/403) and dimmed refresh", () => {
    assert.match(frame, /-loading/); assert.match(frame, /Retry/); assert.match(frame, /denied \? undefined/); assert.match(frame, /aria-busy/);
    for (const f of ["TrafficSourcesSection", "AudienceSection", "EventAnalyticsSection"]) assert.match(code(read(`${C}${f}.tsx`)), /<SectionFrame/);
    const card = code(read(`${C}PageListCard.tsx`)); assert.match(card, /pages-\$\{kind\}-loading/); assert.match(card, /Retry/); assert.match(card, /Empty/); assert.match(card, /aria-busy/);
    const client = code(read(`${C}VisitorAnalyticsClient.tsx`)); assert.match(client, /Retry/); assert.match(client, /<Skeleton/); assert.match(client, /Choose a valid start and end date/);
  });
  test("SOURCE: the hooks never retry a 4xx and do not refetch on window focus (no duplicate requests)", () => {
    const h = code(read("src/hooks/useVisitorAnalytics.ts")); assert.match(h, /status >= 400 && status < 500/); assert.equal((h.match(/refetchOnWindowFocus: false/g) ?? []).length, 2); assert.match(h, /staleTime: 60_000/);
    for (const fn of ["useVisitorOverview", "useVisitorTrafficSources", "useVisitorAudience", "useVisitorPages", "useVisitorEvents"]) assert.equal((h.match(new RegExp(`export const ${fn}\\b`, "g")) ?? []).length, 1);
    assert.ok(!/useQuery/.test(code(read("src/hooks/useVisitorExport.ts"))), "export fetches fresh data and does not add dashboard queries");
  });
  test("tracking-status messages for every section: unavailable (not zero), real zero, partial range - and tracking switched off", () => {
    const r = (status) => ({ ...T.parseAudienceResponse(audienceBody({ status })) });
    assert.match(T.statusMessage(r("tracking_not_started"), "Audience").description, /not zero/); assert.match(T.statusMessage(r("no_data_in_range"), "Audience").description, /real zero/);
    assert.match(T.statusMessage(r("partial_range"), "Audience").description, /missing, not zero/); assert.equal(T.statusMessage(r("ok"), "Audience"), null);
    assert.equal(T.pageListState("tracking_not_started"), "unavailable"); assert.equal(T.pageListState("no_data_in_range"), "empty");
    const o = V.parseOverviewResponse(overviewBody()); o.meta.trackingEnabled = false; assert.ok(V.statusNotices(o).some((n) => /switched off/.test(n.title)));
  });
  test("export notice never calls a partial file complete; success wording appears only for complete files", async () => {
    const full = T.exportSummary(await T.buildExport("events", DATES, fakeApi())); assert.equal(full.type, "success"); assert.match(full.title, /^Exported 9 rows: visitor-analytics_events_/); assert.match(full.lines[0], /Totals only/);
    const part = T.exportSummary(await T.buildExport("pages-popular", DATES, fakeApi({ pageTotal: 20_000 }))); assert.equal(part.type, "warning"); assert.ok(!/^Exported/.test(part.title));
    assert.match(T.exportSummary({ kind: "file", filename: "f.csv", csv: "", rows: 1, complete: true, limitations: [], range: { fromDate: "a", toDate: "b" } }).title, /1 row:/);
  });
  test("a plain-language guide exists for non-technical owners and covers dashes vs zeros, partial history, time zone, orders and exports", () => {
    const text = V.ABOUT_NUMBERS.map((a) => `${a.term} ${a.text}`).join(" ");
    for (const re of [/Dashes/, /real zero/, /Earlier history/, /Asia\/Dhaka/, /Orders reports/, /PARTIAL/, /do not add up/, /new again/]) assert.match(text, re);
    assert.match(code(read(`${C}VisitorAnalyticsClient.tsx`)), /<AboutNumbers \/>/);
  });
  test("consistent number formatting: counts with thousands separators, unknown as an em dash, percentages to one decimal", () => {
    assert.equal(T.formatCount(12345), "12,345"); assert.equal(T.formatCount(null), "—"); assert.equal(T.formatCount(0), "0"); assert.equal(T.formatPercent(0), "0.0%"); assert.equal(T.formatPercent(null), "—"); assert.equal(V.formatDuration(185), "3m 05s");
  });
});

describe("responsive layout and render efficiency (source level; no browser was run)", () => {
  test("SOURCE: toolbar wraps, export / refresh group wraps, tables scroll inside their own container, grids collapse to one column on phones", () => {
    const client = code(read(`${C}VisitorAnalyticsClient.tsx`)), filter = code(read(`${C}DateRangeFilter.tsx`));
    assert.match(client, /flex flex-wrap items-end justify-between gap-3/); assert.match(client, /flex flex-wrap items-center gap-2/); assert.match(filter, /flex flex-wrap items-start gap-3/);
    assert.match(code(read(`${C}PageListCard.tsx`)), /overflow-x-auto/); assert.match(code(read(`${C}PageAnalyticsSection.tsx`)), /grid-cols-1[^"]*lg:grid-cols-2/); assert.match(code(read(`${C}TrafficSourcesSection.tsx`)), /grid-cols-1[^"]*lg:grid-cols-2/);
    assert.match(code(read(`${C}AboutNumbers.tsx`)), /grid-cols-1[^"]*md:grid-cols-2/); assert.match(code(read(`${C}SectionFrame.tsx`)), /flex-wrap/);
    assert.match(code(read(`${C}ExportMenu.tsx`)), /Dropdown/);
  });
  test("SOURCE: the Refresh loading subscription is isolated in its own component, so a fetch re-renders only that button", () => {
    const client = code(read(`${C}VisitorAnalyticsClient.tsx`)); const main = client.slice(client.indexOf("export default function VisitorAnalyticsClient"));
    assert.match(client, /function RefreshButton/); assert.ok(!/useIsFetching|useQueryClient/.test(main)); assert.match(client, /<RefreshButton disabled=\{params === null\} \/>/);
    assert.match(main, /useMemo\(\(\) => buildOverviewParams\(sel\), \[sel\]\)/); assert.match(read("next.config.ts"), /reactCompiler: true/);
  });
});

describe("scope", () => {
  test("SOURCE: Phase 06 is not started; the documentation for 05E exists", () => {
    assert.ok(!/phase 06|p06/i.test(read(`${C}ExportMenu.tsx`) + read("src/hooks/useVisitorExport.ts")));
    assert.match(read("docs/05E-filters-export-polish.md"), /Export formats and limitations/);
  });
});
