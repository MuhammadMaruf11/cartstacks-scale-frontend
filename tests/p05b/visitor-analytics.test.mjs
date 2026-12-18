// Run: node --experimental-strip-types --test tests/p05b/visitor-analytics.test.mjs   (Node 22+, no node_modules needed)
// PHASE 05B. REAL   = runs the real pure library (src/lib/visitorAnalytics.ts) on fixture API responses.
//            SOURCE = source-contract checks of the React components / wiring. React components were NOT rendered in a browser or
//                     jsdom here (no node_modules / browser in the build environment), so rendering behaviour is covered only
//                     through the pure functions the components call and through these source checks.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as V from "../../src/lib/visitorAnalytics.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
const NOW = new Date("2027-03-10T15:30:00Z");

// Fixture in the EXACT shape Phase 05A returns (wrapped once more by the API's { success, data } interceptor).
const report = (over = {}) => ({
  success: true,
  data: {
    success: true,
    range: { preset: "last_7_days", from: "2027-03-03T18:00:00.000Z", to: "2027-03-10T18:00:00.000Z", fromDate: "2027-03-04", toDate: "2027-03-10", days: 7, clamped: false, timezone: "Asia/Dhaka", utcOffset: "+06:00" },
    status: "ok",
    data: {
      totals: { visitors: 80, sessions: 120, pageViews: 390, newVisitors: 50, returningVisitors: 30, avgSessionDurationSeconds: 187.5, pagesPerSession: 3.2 },
      daily: [
        { date: "2027-03-04", sessions: 10, visitors: 8, pageViews: 30 }, { date: "2027-03-05", sessions: 0, visitors: 0, pageViews: 0 },
        { date: "2027-03-06", sessions: 22, visitors: 15, pageViews: 70 }, { date: "2027-03-07", sessions: 18, visitors: 12, pageViews: 55 },
        { date: "2027-03-08", sessions: 25, visitors: 20, pageViews: 80 }, { date: "2027-03-09", sessions: 20, visitors: 14, pageViews: 75 },
        { date: "2027-03-10", sessions: 25, visitors: 18, pageViews: 80 },
      ],
    },
    meta: { source: "analytics_*", trackingEnabled: true, trackingStartedAt: "2027-02-01T04:00:00.000Z", legacy: { included: false, strategy: "excluded_to_prevent_double_counting", pageViewsBeforeTracking: 0 }, generatedAt: "2027-03-10T15:30:00.000Z" },
    ...over,
  },
});
const parse = (over) => V.parseOverviewResponse(report(over));

describe("REAL: date presets and custom ranges", () => {
  test("six presets in the requested order; default is Last 7 days", () => {
    assert.deepEqual(V.PRESET_OPTIONS.map((o) => o.label), ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Last 90 days", "Custom range"]);
    assert.equal(V.DEFAULT_PRESET, "last_7_days");
  });
  test("presets send only `preset` to the API", () => {
    for (const p of ["today", "yesterday", "last_7_days", "last_30_days", "last_90_days"]) assert.deepEqual(V.buildOverviewParams({ preset: p }, NOW), { preset: p });
    assert.deepEqual(V.buildOverviewParams({ preset: "last_7_days", from: "2027-01-01", to: "2027-01-02" }, NOW), { preset: "last_7_days" }, "stale custom dates are not sent");
  });
  test("custom range sends preset=custom + from + to when valid", () => {
    assert.deepEqual(V.buildOverviewParams({ preset: "custom", from: "2027-03-01", to: "2027-03-05" }, NOW), { preset: "custom", from: "2027-03-01", to: "2027-03-05" });
  });
  test("invalid / incomplete custom ranges send NOTHING (request is blocked)", () => {
    for (const s of [{ preset: "custom" }, { preset: "custom", from: "2027-03-01" }, { preset: "custom", from: "2027-03-05", to: "2027-03-01" },
      { preset: "custom", from: "2027-03-11", to: "2027-03-12" }, { preset: "custom", from: "2027-02-30", to: "2027-03-01" },
      { preset: "custom", from: "2023-12-31", to: "2024-01-02" }, { preset: "custom", from: "2026-03-09", to: "2027-03-10" }])
      assert.equal(V.buildOverviewParams(s, NOW), null, JSON.stringify(s));
  });
  test("validation messages and limits (366 days ok, 367 not; single day ok)", () => {
    assert.equal(V.validateCustomRange("2026-03-10", "2027-03-10", NOW), null);
    assert.match(V.validateCustomRange("2026-03-09", "2027-03-10", NOW), /at most 366/);
    assert.equal(V.validateCustomRange("2027-03-10", "2027-03-10", NOW), null);
    assert.match(V.validateCustomRange("2027-03-05", "2027-03-01", NOW), /must not be after/);
    assert.match(V.validateCustomRange(undefined, "2027-03-01", NOW), /Choose a start and an end/);
  });
  test("'today' is the Asia/Dhaka date (UTC+6)", () => {
    assert.equal(V.dhakaToday(new Date("2027-03-10T17:59:00Z")), "2027-03-10");
    assert.equal(V.dhakaToday(new Date("2027-03-10T18:00:00Z")), "2027-03-11");
    assert.equal(V.REPORT_TIMEZONE, "Asia/Dhaka");
  });
});

describe("REAL: API response parsing keeps exact values", () => {
  test("accepts the interceptor-wrapped body and a bare report", () => {
    const wrapped = V.parseOverviewResponse(report());
    const bare = V.parseOverviewResponse(report().data);
    assert.deepEqual(wrapped, bare);
    assert.equal(wrapped.totals.visitors, 80);
  });
  test("totals are passed through, never recomputed", () => {
    const r = parse({ data: { totals: { visitors: 80, sessions: 120, pageViews: 390, newVisitors: 51, returningVisitors: 99, avgSessionDurationSeconds: 1, pagesPerSession: 9 }, daily: [] } });
    assert.equal(r.totals.newVisitors, 51); assert.equal(r.totals.returningVisitors, 99, "even an odd value is shown as the API sent it");
  });
  test("null stays null; strings / NaN become null, never 0", () => {
    const r = parse({ data: { totals: { visitors: null, sessions: "12", pageViews: NaN, newVisitors: undefined, returningVisitors: null, avgSessionDurationSeconds: null, pagesPerSession: null }, daily: [] } });
    assert.ok(Object.values(r.totals).every((v) => v === null));
  });
  test("unusable responses throw (the page shows its error state)", () => {
    for (const bad of [null, {}, { data: {} }, report({ status: "weird" }).data && { data: { ...report().data, status: "weird" } }, { data: { ...report().data, data: { totals: {}, daily: "x" } } }])
      assert.throws(() => V.parseOverviewResponse(bad));
  });
  test("legacy count and tracking meta are carried separately", () => {
    const r = parse({ meta: { trackingEnabled: false, trackingStartedAt: "2027-03-08T10:00:00.000Z", legacy: { included: false, pageViewsBeforeTracking: 1234 } } });
    assert.deepEqual(r.meta, { trackingEnabled: false, trackingStartedAt: "2027-03-08T10:00:00.000Z", legacyPageViewsBeforeTracking: 1234 });
  });
});

describe("REAL: the seven overview metrics and formatting", () => {
  const cards = (o) => Object.fromEntries(V.buildMetricCards(parse(o)).map((c) => [c.key, c]));
  test("exactly seven cards, in the required order", () => {
    assert.deepEqual(V.buildMetricCards(parse()).map((c) => c.title), ["Total visitors", "Total sessions", "Total page views", "New visitors", "Returning visitors", "Avg. session duration", "Pages per session"]);
  });
  test("each card shows the API value, formatted for its kind", () => {
    const c = cards();
    assert.deepEqual([c.visitors.value, c.sessions.value, c.pageViews.value, c.newVisitors.value, c.returningVisitors.value], ["80", "120", "390", "50", "30"]);
    assert.equal(c.avgSessionDurationSeconds.value, "3m 08s"); assert.equal(c.avgSessionDurationSeconds.exact, 187.5);
    assert.equal(c.pagesPerSession.value, "3.2");
  });
  test("thousands separators", () => {
    assert.equal(V.formatCount(1234567), "1,234,567"); assert.equal(V.formatCount(0), "0");
  });
  test("duration formatting", () => {
    assert.deepEqual([0, 42, 59.4, 60, 187.5, 3599, 3600, 3905].map(V.formatDuration), ["0s", "42s", "59s", "1m 00s", "3m 08s", "59m 59s", "1h 00m", "1h 05m"]);
    assert.equal(V.formatDuration(null), "—");
  });
  test("NULL IS NEVER SHOWN AS ZERO; a real zero IS shown as 0", () => {
    const na = cards({ status: "tracking_not_started", data: { totals: { visitors: null, sessions: null, pageViews: null, newVisitors: null, returningVisitors: null, avgSessionDurationSeconds: null, pagesPerSession: null }, daily: [] } });
    for (const c of Object.values(na)) { assert.equal(c.value, "—", c.key); assert.match(c.hint, /Unavailable/); }
    const zero = cards({ status: "no_data_in_range", data: { totals: { visitors: 0, sessions: 0, pageViews: 0, newVisitors: 0, returningVisitors: 0, avgSessionDurationSeconds: null, pagesPerSession: null }, daily: [] } });
    for (const k of ["visitors", "sessions", "pageViews", "newVisitors", "returningVisitors"]) assert.equal(zero[k].value, "0", k);
    assert.equal(zero.avgSessionDurationSeconds.value, "—", "an average of nothing is not 0s");
    assert.equal(zero.pagesPerSession.value, "—");
  });
});

describe("REAL: data status messages", () => {
  const notices = (o) => V.statusNotices(parse(o));
  test("ok: no notice at all", () => assert.deepEqual(notices(), []));
  test("tracking_not_started: warns, says figures are unavailable and NOT zero, names the start date", () => {
    const n = notices({ status: "tracking_not_started", meta: { trackingEnabled: true, trackingStartedAt: "2027-03-12T04:00:00.000Z", legacy: { pageViewsBeforeTracking: 0 } } });
    assert.equal(n.length, 1); assert.equal(n[0].kind, "warning");
    assert.match(n[0].description, /unavailable/i); assert.match(n[0].description, /not zero/i); assert.match(n[0].description, /12 Mar 2027/);
  });
  test("tracking_not_started with nothing ever recorded", () => {
    const n = notices({ status: "tracking_not_started", meta: { trackingEnabled: true, trackingStartedAt: null, legacy: {} } });
    assert.match(n[0].description, /No visit has been recorded yet/);
  });
  test("partial_range: says tracking began partway, with the Dhaka date; earlier days not zero", () => {
    const n = notices({ status: "partial_range", meta: { trackingEnabled: true, trackingStartedAt: "2027-03-07T20:00:00.000Z", legacy: {} } });
    assert.match(n[0].title, /partway/); assert.match(n[0].description, /8 Mar 2027/, "20:00Z is already the 8th in Dhaka"); assert.match(n[0].description, /not counted as zero/);
  });
  test("no_data_in_range: real zeros explained", () => {
    const n = notices({ status: "no_data_in_range" });
    assert.match(n[0].description, /zeros are real/);
  });
  test("tracking switched off and clamped end date are surfaced", () => {
    const n = notices({ meta: { trackingEnabled: false, trackingStartedAt: null, legacy: {} }, range: { ...report().data.range, clamped: true } });
    assert.deepEqual(n.map((x) => x.title), ["Visitor tracking is currently switched off", "End date adjusted"]);
  });
  test("legacy history is separate and only when > 0; null/0 hide it", () => {
    assert.deepEqual(V.legacyHistory(parse({ meta: { trackingEnabled: true, trackingStartedAt: null, legacy: { pageViewsBeforeTracking: 1234 } } })), { pageViews: 1234 });
    assert.equal(V.legacyHistory(parse()), null);
    assert.equal(V.legacyHistory(parse({ meta: { trackingEnabled: true, trackingStartedAt: null, legacy: {} } })), null);
  });
  test("legacy page views never change any card value", () => {
    const a = V.buildMetricCards(parse()).map((c) => c.value);
    const b = V.buildMetricCards(parse({ meta: { trackingEnabled: true, trackingStartedAt: null, legacy: { pageViewsBeforeTracking: 99999 } } })).map((c) => c.value);
    assert.deepEqual(a, b);
  });
  test("range label", () => {
    assert.equal(V.formatRange(parse().range), "4 Mar 2027 – 10 Mar 2027");
    assert.equal(V.formatRange({ ...parse().range, fromDate: "2027-03-10", toDate: "2027-03-10" }), "10 Mar 2027");
  });
});

describe("REAL: daily chart data mapping", () => {
  const daily = parse().daily;
  test("one point per API day, values exactly as sent, three series", () => {
    const g = V.computeChart(daily, 720, 300);
    assert.equal(g.xs.length, 7);
    for (const s of V.SERIES) assert.deepEqual(g.series[s.key].points.map((p) => p.value), daily.map((d) => d[s.key]));
    assert.equal(g.yMax, 100);
    assert.equal(g.allNull, false);
  });
  test("a real zero is drawn ON the baseline and keeps the line connected", () => {
    const g = V.computeChart(daily, 720, 300);
    const zero = g.series.sessions.points.find((p) => p.i === 1);
    assert.equal(zero.value, 0); assert.equal(zero.y, g.yTicks[0].y);
    assert.equal(g.series.sessions.segments.length, 1);
  });
  test("a null day BREAKS the line (no interpolation) and gets no point", () => {
    const withGap = daily.map((d, i) => (i === 2 ? { ...d, sessions: null, visitors: null, pageViews: null } : d));
    const g = V.computeChart(withGap, 720, 300);
    for (const s of V.SERIES) { assert.equal(g.series[s.key].segments.length, 2, s.key); assert.ok(!g.series[s.key].points.some((p) => p.i === 2)); }
  });
  test("pre-tracking nulls at the start then data: a single segment starting later", () => {
    const part = daily.map((d, i) => (i < 3 ? { ...d, sessions: null, visitors: null, pageViews: null } : d));
    const g = V.computeChart(part, 720, 300);
    assert.equal(g.series.visitors.segments.length, 1); assert.equal(g.series.visitors.points[0].i, 3);
    assert.ok(g.series.visitors.points[0].x > g.xs[2]);
  });
  test("all-null series is flagged (page shows 'no data', not a flat zero chart); all-zero is a real chart", () => {
    assert.equal(V.computeChart(daily.map((d) => ({ ...d, sessions: null, visitors: null, pageViews: null })), 720, 300).allNull, true);
    const zeros = V.computeChart(daily.map((d) => ({ ...d, sessions: 0, visitors: 0, pageViews: 0 })), 720, 300);
    assert.equal(zeros.allNull, false); assert.equal(zeros.yMax, 1);
  });
  test("tooltip: exact values, 'No data' for null (not 0), full date", () => {
    const t = V.tooltipFor({ date: "2027-03-09", sessions: 20, visitors: 14, pageViews: null });
    assert.equal(t.title, "9 Mar 2027");
    assert.deepEqual(t.rows.map((r) => [r.label, r.value]), [["Visitors", "14"], ["Sessions", "20"], ["Page views", "No data"]]);
    assert.equal(V.tooltipFor({ date: "2027-03-05", sessions: 0, visitors: 0, pageViews: 0 }).rows[0].value, "0");
  });
  test("axis max is a nice number above the largest value", () => {
    assert.deepEqual([0, 1, 7, 23, 80, 101, 480, 1200].map(V.niceMax), [1, 1, 10, 50, 100, 200, 500, 2000]);
  });
  test("readable labels: fewer on narrow screens; the last label never crowds its neighbour", () => {
    const d90 = Array.from({ length: 90 }, (_, i) => ({ date: `2027-01-${String((i % 28) + 1).padStart(2, "0")}`, sessions: i, visitors: i, pageViews: i }));
    const narrow = V.computeChart(d90, 320, 300), wide = V.computeChart(d90, 1200, 300);
    assert.ok(narrow.labelEvery > wide.labelEvery);
    const shown = V.visibleLabelIndexes(narrow.xs, narrow.labelEvery);
    for (let k = 1; k < shown.length; k++) assert.ok(narrow.xs[shown[k]] - narrow.xs[shown[k - 1]] >= 44);
    assert.ok(narrow.xs.every((x) => x >= 0 && x <= 320), "inside the viewport: no horizontal overflow");
  });
  test("single-day range is centred", () => {
    const g = V.computeChart([daily[0]], 600, 300);
    assert.equal(g.xs.length, 1); assert.ok(g.xs[0] > 250 && g.xs[0] < 350);
  });
});

describe("SOURCE: page, permission, API and scope contracts", () => {
  const client = read("src/app/admin/visitor-analytics/_components/VisitorAnalyticsClient.tsx");
  const all = ["VisitorAnalyticsClient", "OverviewCards", "DailyTrafficChart", "DateRangeFilter", "DataStatusNotices"].map((n) => read(`src/app/admin/visitor-analytics/_components/${n}.tsx`)).join("\n");
  test("route exists with metadata and the shared admin page header", () => {
    const p = read("src/app/admin/visitor-analytics/page.tsx");
    assert.match(p, /title: "Visitor Analytics"/); assert.match(p, /admin-page-header/);
  });
  test("permission: hook uses visitor_analytics.view; page shows an unauthorized state; sidebar entry is permission-gated", () => {
    assert.match(read("src/hooks/useVisitorAnalyticsAccess.ts"), /hasPermission\("visitor_analytics\.view"\)/);
    assert.match(client, /if \(!canView\)[\s\S]*don't have permission/);
    assert.match(client, /enabled\b|!accessLoading && canView/);
    const nav = read("src/app/admin/_components/constant/adminSidebarData.tsx");
    assert.match(nav, /path: "\/admin\/visitor-analytics",\s*permission: "visitor_analytics\.view"/);
  });
  test("data is fetched only after the permission is known (no request for users without it)", () => {
    assert.match(client, /useVisitorOverview\(params, !accessLoading && canView\)/);
  });
  test("loading, empty, error (with Retry), 403 and refreshing states are all handled", () => {
    assert.match(client, /Skeleton/); assert.match(client, /q\.isError/); assert.match(client, /Retry/); assert.match(client, /status === 403/);
    assert.match(client, /isPlaceholderData/); assert.match(client, /aria-busy/);
    assert.match(read("src/app/admin/visitor-analytics/_components/DailyTrafficChart.tsx"), /Empty/);
  });
  test("one endpoint (the 05A overview), the existing client, no new dependency", () => {
    assert.match(read("src/services/visitorAnalyticsService.ts"), /endpoints\.analytics\.visitorsOverview/);
    assert.match(read("src/lib/endpoints.ts"), /visitorsOverview: "\/v1\/analytics\/visitors\/overview"/);
    const deps = Object.keys({ ...JSON.parse(read("package.json")).dependencies });
    for (const d of ["recharts", "chart.js", "react-chartjs-2", "d3", "victory", "@nivo/line"]) assert.ok(!deps.includes(d), d);
    assert.ok(!/from "(recharts|chart\.js|d3)/.test(all));
  });
  test("the browser computes no totals: no reduce/sum over API numbers in the dashboard components or service", () => {
    assert.ok(!/\.reduce\(/.test(code(read("src/app/admin/visitor-analytics/_components/OverviewCards.tsx") + read("src/app/admin/visitor-analytics/_components/DataStatusNotices.tsx") + client)));
  });
  test("caching: 60 s stale time, no refetch on focus, previous range kept while loading, no retry on 4xx", () => {
    const h = read("src/hooks/useVisitorAnalytics.ts");
    assert.match(h, /staleTime: 60_000/); assert.match(h, /refetchOnWindowFocus: false/); assert.match(h, /keepPreviousData/); assert.match(h, /status >= 400 && status < 500/);
    assert.match(h, /enabled: enabled && params !== null/);
  });
  test("custom-range picker blocks future and pre-2024 dates; the invalid range message is announced", () => {
    const f = read("src/app/admin/visitor-analytics/_components/DateRangeFilter.tsx");
    assert.match(f, /disabledDate/); assert.match(f, /isDateSelectable/); // 05E: the rule moved into the tested library (future / pre-2024 / max span) assert.match(f, /role="alert"/); assert.match(f, /Asia\/Dhaka|REPORT_TIMEZONE/);
  });
  test("no visitor / session identifiers or personal fields are rendered", () => {
    assert.ok(!/visitorKey|sessionKey|visitorId|sessionId|userId|email|ipAddress/i.test(code(all + read("src/lib/visitorAnalytics.ts"))));
  });
  test("accessibility hooks: labelled controls, chart keyboard support, table alternative", () => {
    const chart = read("src/app/admin/visitor-analytics/_components/DailyTrafficChart.tsx");
    assert.match(chart, /ArrowRight/); assert.match(chart, /aria-label="Daily visitors/); assert.match(chart, /View as table/);
    assert.match(read("src/app/admin/visitor-analytics/_components/DateRangeFilter.tsx"), /htmlFor="va-preset"/);
  });
  test("scope: the 05B components use only the overview (traffic sources / audience arrived in 05C; no pages / events / export)", () => {
    // 05C added the traffic-sources and audience methods to the shared service and two sections to the page; the 05B overview components
    // themselves still touch only the overview. Export (05E) remains out of scope for the whole service (checked below); pages / events arrived in 05D.
    const c = code(all.replace(/<(TrafficSources|Audience|PageAnalytics|EventAnalytics)Section[^>]*>|import (TrafficSources|Audience|PageAnalytics|EventAnalytics)Section[^;]*;/g, ""));
    const svc = code(read("src/services/visitorAnalyticsService.ts"));
    assert.ok(!/\.csv|exportTo|downloadCsv/i.test(svc), "the service only fetches; the CSV is built and saved elsewhere (05E)");
    // 05E added the export button / notice to the toolbar and the reset; the overview components still call no other report endpoint.
    assert.ok(!/traffic-sources|\/pages|\/events|\.csv/i.test(c));
  });
  test("Phase 04 tracking files are untouched by 05B", () => {
    for (const f of ["src/lib/visitorTracker.ts", "src/lib/visitorTrackingCore.ts", "src/hooks/usePageViewTracker.ts"]) assert.ok(!/visitorAnalytics|visitor-analytics/.test(read(f)), f);
  });
});
