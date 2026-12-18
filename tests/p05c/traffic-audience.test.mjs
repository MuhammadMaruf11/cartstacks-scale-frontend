// Run: node --experimental-strip-types --test tests/p05c/traffic-audience.test.mjs   (Node 22+, no node_modules needed)
// PHASE 05C. REAL   = runs the real pure library (src/lib/visitorTraffic.ts, plus the 05B date library) on fixtures in the EXACT shape
//                     Phase 05A returns (wrapped once more by the API's { success, data } interceptor).
//            SOURCE = source-contract checks of the React components / hooks / service wiring. React components were NOT rendered in a
//                     browser or jsdom (no node_modules / antd / jsdom in the build environment): rendering behaviour (loading, empty,
//                     error, retry, missing country, tracking statuses, percentages) is covered through the pure view-model functions the
//                     components render from, plus these source checks. Responsive layout is checked as source (Tailwind classes), not pixels.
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
const wrap = (body) => ({ success: true, data: body });

const trafficBody = (over = {}) => base({
  data: {
    totalSessions: 200,
    channels: [
      { key: "direct", sessions: 100, visitors: 70, share: 0.5 }, { key: "organic", sessions: 50, visitors: 40, share: 0.25 },
      { key: "referral", sessions: 30, visitors: 25, share: 0.15 }, { key: "campaign", sessions: 20, visitors: 15, share: 0.1 },
    ],
    referrerDomains: {
      items: [{ domain: "google.com", sessions: 50, visitors: 40, share: 0.25 }, { domain: "facebook.com", sessions: 30, visitors: 25, share: 0.15 }],
      page: 1, pageSize: 10, total: 2, totalPages: 1,
    },
    campaigns: [{ source: "newsletter", medium: "email", campaign: "eid-sale", sessions: 12, visitors: 10 }, { source: null, medium: null, campaign: "spring", sessions: 8, visitors: 6 }],
  },
  ...over,
});
const audienceBody = (over = {}) => base({
  data: {
    totalSessions: 200,
    devices: [{ key: "mobile", sessions: 120, visitors: 80, share: 0.6 }, { key: "desktop", sessions: 70, visitors: 50, share: 0.35 }, { key: "tablet", sessions: 10, visitors: 9, share: 0.05 }],
    browsers: [{ key: "Chrome", sessions: 150, visitors: 100, share: 0.75 }, { key: "Samsung Internet", sessions: 30, visitors: 20, share: 0.15 }, { key: "Other", sessions: 20, visitors: 15, share: 0.1 }],
    operatingSystems: [{ key: "Android", sessions: 110, visitors: 75, share: 0.55 }, { key: "iOS", sessions: 40, visitors: 30, share: 0.2 }, { key: "macOS", sessions: 50, visitors: 40, share: 0.25 }],
    countries: { available: true, items: [{ country: "BD", sessions: 150, visitors: 100, share: 0.75 }, { country: "US", sessions: 20, visitors: 15, share: 0.1 }], unknownSessions: 30 },
  },
  ...over,
});
const noCountries = (over = {}) => audienceBody({ data: { ...audienceBody().data, countries: { available: false, items: [], unknownSessions: 200, reason: "No country data recorded (needs a CDN country header and VISITOR_TRACKING_TRUST_COUNTRY_HEADER=true)" } }, ...over });

// What Phase 05A returns for each non-ok status (see visitor-report.service.ts)
const trafficNotStarted = () => trafficBody({ status: "tracking_not_started", data: { totalSessions: null, channels: [], referrerDomains: { items: [], page: 1, pageSize: 10, total: 0, totalPages: 1 }, campaigns: [] }, meta: { trackingEnabled: true, trackingStartedAt: "2027-03-12T04:00:00.000Z", legacy: { pageViewsBeforeTracking: 0 } } });
const trafficNoData = () => trafficBody({ status: "no_data_in_range", data: {
  totalSessions: 0,
  channels: ["direct", "organic", "referral", "campaign"].map((key) => ({ key, sessions: 0, visitors: 0, share: null })),
  referrerDomains: { items: [], page: 1, pageSize: 10, total: 0, totalPages: 1 }, campaigns: [],
} });
const audienceNotStarted = () => audienceBody({ status: "tracking_not_started", data: { totalSessions: null, devices: [], browsers: [], operatingSystems: [], countries: { available: false, items: [], unknownSessions: null } }, meta: { trackingEnabled: true, trackingStartedAt: null, legacy: {} } });
const audienceNoData = () => audienceBody({ status: "no_data_in_range", data: {
  totalSessions: 0, devices: ["desktop", "mobile", "tablet"].map((key) => ({ key, sessions: 0, visitors: 0, share: null })), browsers: [], operatingSystems: [],
  countries: { available: false, items: [], unknownSessions: 0 },
} });

const tr = (b = trafficBody()) => T.parseTrafficResponse(wrap(b));
const au = (b = audienceBody()) => T.parseAudienceResponse(wrap(b));

describe("REAL: response parsing keeps the exact 05A fields", () => {
  test("accepts the interceptor-wrapped body and the bare report", () => {
    assert.deepEqual(T.parseTrafficResponse(wrap(trafficBody())), T.parseTrafficResponse(trafficBody()));
    assert.deepEqual(T.parseAudienceResponse(wrap(audienceBody())), T.parseAudienceResponse(audienceBody()));
  });
  test("traffic: totals, channels, paged referrers and campaigns are carried as sent", () => {
    const r = tr();
    assert.equal(r.totalSessions, 200);
    assert.deepEqual(r.channels.map((c) => [c.key, c.sessions, c.visitors, c.share]), [["direct", 100, 70, 0.5], ["organic", 50, 40, 0.25], ["referral", 30, 25, 0.15], ["campaign", 20, 15, 0.1]]);
    assert.deepEqual(r.referrerDomains.items[0], { domain: "google.com", sessions: 50, visitors: 40, share: 0.25 });
    assert.deepEqual([r.referrerDomains.page, r.referrerDomains.pageSize, r.referrerDomains.total, r.referrerDomains.totalPages], [1, 10, 2, 1]);
    assert.deepEqual(r.campaigns[1], { source: null, medium: null, campaign: "spring", sessions: 8, visitors: 6 });
  });
  test("audience: devices, browsers, operating systems and countries are carried as sent", () => {
    const r = au();
    assert.equal(r.devices.length, 3); assert.equal(r.browsers[1].key, "Samsung Internet"); assert.equal(r.operatingSystems[0].key, "Android");
    assert.deepEqual(r.countries, { available: true, items: [{ country: "BD", sessions: 150, visitors: 100, share: 0.75 }, { country: "US", sessions: 20, visitors: 15, share: 0.1 }], unknownSessions: 30 });
  });
  test("null stays null; strings / NaN never become 0; a missing key becomes 'unknown'", () => {
    const r = T.parseTrafficResponse(trafficBody({ data: { ...trafficBody().data, totalSessions: "200", channels: [{ key: null, sessions: "5", visitors: NaN, share: undefined }] } }));
    assert.equal(r.totalSessions, null); assert.deepEqual(r.channels[0], { key: "unknown", sessions: null, visitors: null, share: null });
  });
  test("unusable responses throw (the section shows its error state with Retry)", () => {
    for (const bad of [null, {}, { data: {} }, wrap({ ...trafficBody(), status: "weird" }), wrap({ ...trafficBody(), data: { channels: "x" } }), wrap({ ...trafficBody(), data: { ...trafficBody().data, referrerDomains: null } })])
      assert.throws(() => T.parseTrafficResponse(bad));
    for (const bad of [null, wrap({ ...audienceBody(), status: "weird" }), wrap({ ...audienceBody(), data: { ...audienceBody().data, devices: {} } }), wrap({ ...audienceBody(), data: { ...audienceBody().data, countries: null } })])
      assert.throws(() => T.parseAudienceResponse(bad));
  });
});

describe("REAL: percentages are safe and never misleading", () => {
  test("safePercent: a plain ratio, 0..100", () => {
    assert.equal(T.safePercent(1, 4), 25); assert.equal(T.safePercent(4, 4), 100); assert.equal(T.safePercent(0, 4), 0);
  });
  test("safePercent: null (not 0) when the basis is missing, zero or implausible", () => {
    for (const [p, w] of [[1, 0], [1, null], [null, 5], [undefined, 5], [1, NaN], [Infinity, 5], [-1, 5], [6, 5], [0, 0]]) assert.equal(T.safePercent(p, w), null, `${p}/${w}`);
  });
  test("sharePercent prefers the API share (x100), falls back to counts, else null", () => {
    assert.equal(T.sharePercent(0.25, 50, 200), 25);
    assert.equal(T.sharePercent(0.5, 1, 1000), 50, "the API's number wins, it is not recomputed");
    assert.equal(T.sharePercent(null, 50, 200), 25);
    assert.equal(T.sharePercent(null, 5, 0), null); assert.equal(T.sharePercent(null, null, 200), null);
    assert.equal(T.sharePercent(1.7, 5, 10), 50, "an out-of-range share is ignored");
  });
  test("formatPercent: '—' for unknown, 0.0% for a real zero, <0.1% for a tiny positive, one decimal otherwise", () => {
    assert.equal(T.formatPercent(null), "—"); assert.equal(T.formatPercent(NaN), "—");
    assert.equal(T.formatPercent(0), "0.0%"); assert.equal(T.formatPercent(0.04), "<0.1%"); assert.equal(T.formatPercent(0.05), "0.1%");
    assert.equal(T.formatPercent(33.333), "33.3%"); assert.equal(T.formatPercent(100), "100.0%");
  });
  test("formatCount: thousands separators; null '—', 0 '0'", () => {
    assert.deepEqual([1234567, 0, null].map(T.formatCount), ["1,234,567", "0", "—"]);
  });
  test("channel percentages come from the API and add up to 100 for the fixture", () => {
    const rows = T.buildBreakdown(tr().channels, 200);
    assert.deepEqual(rows.map((r) => r.percentText), ["50.0%", "25.0%", "15.0%", "10.0%"]);
    assert.equal(rows.reduce((n, r) => n + r.percent, 0), 100);
  });
  test("bars: width = share, an unknown share draws NO bar and says '—', bar never exceeds 100", () => {
    const rows = T.buildBreakdown([{ key: "a", sessions: 3, visitors: 1, share: null }, { key: "b", sessions: 0, visitors: 0, share: 0 }, { key: "c", sessions: 9, visitors: 9, share: 1 }], null);
    assert.deepEqual(rows.map((r) => [r.percentText, r.barPct]), [["—", 0], ["0.0%", 0], ["100.0%", 100]]);
  });
  test("campaign share = sessions / ALL sessions (a safe ratio the API does not send); '—' when the total is unknown", () => {
    const v = T.buildTrafficView(tr());
    assert.deepEqual(v.campaigns.map((c) => c.percentText), ["6.0%", "4.0%"]);
    const noTotal = T.buildTrafficView(tr(trafficBody({ data: { ...trafficBody().data, totalSessions: null } })));
    assert.equal(noTotal.state, "unavailable");
  });
});

describe("REAL: labels", () => {
  test("channels / devices / OS get readable names; unexpected future keys are kept, not dropped", () => {
    assert.deepEqual(["direct", "organic", "referral", "campaign", "social", "desktop", "ios", "iOS", "macOS", "unknown"].map(T.categoryLabel),
      ["Direct", "Organic search", "Referral", "Campaign", "Social", "Desktop", "iOS", "iOS", "macOS", "Unknown"]);
    assert.equal(T.categoryLabel("paid_social"), "Paid social"); assert.equal(T.categoryLabel("Samsung Internet"), "Samsung Internet"); assert.equal(T.categoryLabel(""), "Unknown");
  });
  test("a channel the API adds later (e.g. social) is rendered from the data", () => {
    const body = trafficBody({ data: { ...trafficBody().data, channels: [...trafficBody().data.channels, { key: "social", sessions: 4, visitors: 3, share: 0.02 }] } });
    assert.ok(T.buildTrafficView(tr(body)).channels.some((c) => c.label === "Social" && c.sessionsText === "4"));
  });
  test("country codes become names; invalid codes are shown as given; null is Unknown", () => {
    assert.match(T.countryLabel("BD"), /Bangladesh|BD/); assert.match(T.countryLabel("bd"), /BD/);
    assert.equal(T.countryLabel("XYZ"), "XYZ"); assert.equal(T.countryLabel(null), "Unknown");
  });
  test("campaign without a name shows '(not set)'", () => {
    assert.equal(T.campaignLabel({ source: "a", medium: "b", campaign: null, sessions: 1, visitors: 1 }), "(not set)");
    const v = T.buildTrafficView(tr()); assert.equal(v.campaigns[1].source, "(not set)"); assert.equal(v.campaigns[1].medium, "(not set)");
  });
});

describe("REAL: traffic sources rendering model", () => {
  test("ready: summary tiles, channels, referrers, campaigns", () => {
    const v = T.buildTrafficView(tr());
    assert.equal(v.state, "ready"); assert.equal(v.message, null);
    assert.deepEqual(v.summary.map((c) => [c.key, c.value]), [["totalSessions", "200"], ["topChannel", "Direct"], ["referrerDomains", "2"], ["campaignSessions", "20"]]);
    assert.equal(v.summary[1].hint, "100 sessions · 50.0%"); assert.match(v.summary[3].hint, /^10\.0% of all sessions/);
    assert.deepEqual(v.channels.map((c) => c.label), ["Direct", "Organic search", "Referral", "Campaign"]);
    assert.deepEqual(v.referrers.rows.map((r) => [r.domain, r.sessionsText, r.visitorsText, r.percentText]), [["google.com", "50", "40", "25.0%"], ["facebook.com", "30", "25", "15.0%"]]);
    assert.equal(v.campaigns[0].label, "eid-sale"); assert.equal(v.campaigns[0].source, "newsletter"); assert.equal(v.campaigns[0].medium, "email");
  });
  test("referrer paging text and buttons follow the API meta", () => {
    const body = trafficBody({ data: { ...trafficBody().data, referrerDomains: { items: Array.from({ length: 10 }, (_, i) => ({ domain: `d${i}.com`, sessions: 1, visitors: 1, share: 0.005 })), page: 2, pageSize: 10, total: 34, totalPages: 4 } } });
    const r = T.buildTrafficView(tr(body)).referrers;
    assert.equal(r.rangeText, "11–20 of 34"); assert.deepEqual([r.hasPrev, r.hasNext, r.page, r.totalPages], [true, true, 2, 4]);
    const last = T.buildTrafficView(tr(trafficBody({ data: { ...trafficBody().data, referrerDomains: { items: [{ domain: "z.com", sessions: 1, visitors: 1, share: 0.005 }], page: 4, pageSize: 10, total: 31, totalPages: 4 } } }))).referrers;
    assert.equal(last.rangeText, "31–31 of 31"); assert.equal(last.hasNext, false);
    const single = T.buildTrafficView(tr()).referrers; assert.deepEqual([single.hasPrev, single.hasNext, single.rangeText], [false, false, "1–2 of 2"]);
  });
  test("zero-valued channels are shown as real zeros (0 sessions, 0.0%), not hidden or dashed", () => {
    const body = trafficBody({ data: { ...trafficBody().data, channels: [{ key: "direct", sessions: 200, visitors: 90, share: 1 }, { key: "organic", sessions: 0, visitors: 0, share: 0 }, { key: "referral", sessions: 0, visitors: 0, share: 0 }, { key: "campaign", sessions: 0, visitors: 0, share: 0 }] } });
    const v = T.buildTrafficView(tr(body));
    assert.deepEqual(v.channels.map((c) => [c.sessionsText, c.percentText]), [["200", "100.0%"], ["0", "0.0%"], ["0", "0.0%"], ["0", "0.0%"]]);
    assert.equal(v.summary[3].value, "0");
  });
  test("a tiny share is '<0.1%', never '0.0%' and never a zero-width lie", () => {
    const body = trafficBody({ data: { ...trafficBody().data, totalSessions: 5000, channels: [{ key: "direct", sessions: 4999, visitors: 1, share: 0.9998 }, { key: "referral", sessions: 1, visitors: 1, share: 0.0002 }] } });
    assert.equal(T.buildTrafficView(tr(body)).channels[1].percentText, "<0.1%");
  });
  test("no campaigns / no referrers while ready: empty lists (the components show their own empty text)", () => {
    const v = T.buildTrafficView(tr(trafficBody({ data: { ...trafficBody().data, campaigns: [], referrerDomains: { items: [], page: 1, pageSize: 10, total: 0, totalPages: 1 } } })));
    assert.deepEqual([v.state, v.campaigns.length, v.referrers.rows.length, v.referrers.rangeText], ["ready", 0, 0, "0 of 0"]);
  });
});

describe("REAL: audience rendering model", () => {
  test("ready: devices, browsers and operating systems with API shares", () => {
    const v = T.buildAudienceView(au());
    assert.equal(v.state, "ready");
    assert.deepEqual(v.devices.map((r) => [r.label, r.sessionsText, r.percentText]), [["Mobile", "120", "60.0%"], ["Desktop", "70", "35.0%"], ["Tablet", "10", "5.0%"]]);
    assert.deepEqual(v.browsers.map((r) => r.label), ["Chrome", "Samsung Internet", "Other"]);
    assert.deepEqual(v.operatingSystems.map((r) => r.label), ["Android", "iOS", "macOS"]);
    assert.deepEqual(v.summary.map((c) => [c.key, c.value]), [["totalSessions", "200"], ["topDevice", "Mobile"], ["topBrowser", "Chrome"], ["topOs", "Android"]]);
  });
  test("countries available: named rows with API shares + the API's unknown remainder", () => {
    const c = T.buildAudienceView(au()).countries;
    assert.equal(c.kind, "ready");
    assert.deepEqual(c.rows.map((r) => [r.sessionsText, r.percentText]), [["150", "75.0%"], ["20", "10.0%"]]);
    assert.deepEqual(c.unknown, { sessionsText: "30", percentText: "15.0%" });
    assert.match(c.note, /Top 10 countries/);
  });
  test("countries available with nothing unknown: no 'not recorded' line", () => {
    const body = audienceBody({ data: { ...audienceBody().data, countries: { available: true, items: [{ country: "BD", sessions: 200, visitors: 100, share: 1 }], unknownSessions: 0 } } });
    assert.equal(T.buildAudienceView(au(body)).countries.unknown, null);
  });
  test("a zero-session tablet row is a real zero", () => {
    const body = audienceBody({ data: { ...audienceBody().data, devices: [{ key: "mobile", sessions: 200, visitors: 100, share: 1 }, { key: "desktop", sessions: 0, visitors: 0, share: 0 }, { key: "tablet", sessions: 0, visitors: 0, share: 0 }] } });
    assert.deepEqual(T.buildAudienceView(au(body)).devices.map((r) => r.sessionsText), ["200", "0", "0"]);
  });
});

describe("REAL: missing country data", () => {
  test("available:false with sessions -> a clear 'not configured' explanation naming the trusted CDN header", () => {
    const c = T.buildAudienceView(au(noCountries())).countries;
    assert.equal(c.kind, "not_configured");
    assert.match(c.title, /Country data is not available/); assert.match(c.description, /trusted CDN country header/);
    assert.match(c.hint, /VISITOR_TRACKING_TRUST_COUNTRY_HEADER/);
    assert.match(c.description, /nothing is guessed from IP/);
  });
  test("no fabricated countries and no country percentages when unavailable", () => {
    const v = T.buildAudienceView(au(noCountries()));
    assert.ok(!("rows" in v.countries)); assert.ok(!("unknown" in v.countries));
  });
  test("the rest of the audience still renders when only countries are missing", () => {
    const v = T.buildAudienceView(au(noCountries()));
    assert.equal(v.state, "ready"); assert.equal(v.devices.length, 3); assert.equal(v.browsers.length, 3);
  });
  test("the CDN explanation is NOT shown when the real reason is tracking status (not started / no visits)", () => {
    assert.equal(T.buildAudienceView(au(audienceNotStarted())).countries.kind, "hidden");
    assert.equal(T.buildAudienceView(au(audienceNoData())).countries.kind, "hidden");
  });
});

describe("REAL: tracking status handling", () => {
  test("tracking_not_started: unavailable (not zero), warning with the start date, no charts or tiles", () => {
    const v = T.buildTrafficView(tr(trafficNotStarted()));
    assert.equal(v.state, "unavailable"); assert.equal(v.message.kind, "warning");
    assert.match(v.message.description, /not zero/); assert.match(v.message.description, /12 Mar 2027/);
    assert.deepEqual([v.summary.length, v.channels.length, v.referrers.rows.length, v.campaigns.length], [0, 0, 0, 0]);
    const a = T.buildAudienceView(au(audienceNotStarted()));
    assert.equal(a.state, "unavailable"); assert.deepEqual([a.summary.length, a.devices.length, a.browsers.length, a.operatingSystems.length], [0, 0, 0, 0]);
    assert.match(a.message.description, /No visit has been recorded yet/);
  });
  test("tracking_not_started never reports 0 sessions or 0%", () => {
    const v = T.buildTrafficView(tr(trafficNotStarted()));
    assert.equal(JSON.stringify(v).includes("0.0%"), false); assert.equal(v.summary.find((c) => c.key === "totalSessions"), undefined);
  });
  test("no_data_in_range: tracked, so a real-zero empty state; no bars, no 'NaN%', no division by zero", () => {
    const v = T.buildTrafficView(tr(trafficNoData()));
    assert.equal(v.state, "empty"); assert.equal(v.message.kind, "info"); assert.match(v.message.description, /real zero/);
    assert.deepEqual([v.channels.length, v.summary.length], [0, 0]);
    const a = T.buildAudienceView(au(audienceNoData()));
    assert.equal(a.state, "empty"); assert.equal(a.devices.length, 0);
    assert.ok(!/NaN|Infinity/.test(JSON.stringify([v, a])));
  });
  test("no_data_in_range with null shares: percentages would be '—', not 0%", () => {
    const rows = T.buildBreakdown(tr(trafficNoData()).channels, 0);
    assert.ok(rows.every((r) => r.percentText === "—" && r.barPct === 0 && r.sessionsText === "0"));
  });
  test("partial_range: data IS shown, with an info note that earlier days are missing (not zero) and the Dhaka start date", () => {
    const v = T.buildTrafficView(tr(trafficBody({ status: "partial_range", meta: { trackingEnabled: true, trackingStartedAt: "2027-03-07T20:00:00.000Z", legacy: {} } })));
    assert.equal(v.state, "ready"); assert.equal(v.channels.length, 4);
    assert.equal(v.message.kind, "info"); assert.match(v.message.description, /8 Mar 2027/); assert.match(v.message.description, /missing, not zero/);
    assert.equal(T.buildAudienceView(au(audienceBody({ status: "partial_range" }))).state, "ready");
  });
  test("ok: no section message at all", () => {
    assert.equal(T.buildTrafficView(tr()).message, null); assert.equal(T.buildAudienceView(au()).message, null);
  });
  test("sectionState edge cases: ok but total null -> unavailable; ok with 0 -> empty", () => {
    assert.equal(T.sectionState("ok", null), "unavailable"); assert.equal(T.sectionState("ok", 0), "empty"); assert.equal(T.sectionState("partial_range", 5), "ready");
  });
});

describe("REAL: shared date filter (Phase 05B) drives every section", () => {
  const sels = [{ preset: "today" }, { preset: "yesterday" }, { preset: "last_7_days" }, { preset: "last_30_days" }, { preset: "last_90_days" }, { preset: "custom", from: "2027-03-01", to: "2027-03-05" }];
  test("traffic and audience requests carry exactly the overview's date params (so one change refreshes all)", () => {
    for (const sel of sels) {
      const date = V.buildOverviewParams(sel, NOW);
      const t = T.trafficQueryParams(date, 1), a = T.audienceQueryParams(date);
      for (const k of Object.keys(date)) { assert.equal(t[k], date[k]); assert.equal(a[k], date[k]); }
    }
  });
  test("another date selection = another request (the query key changes, so the data is re-fetched)", () => {
    const k = (sel) => JSON.stringify([T.trafficQueryParams(V.buildOverviewParams(sel, NOW), 1), T.audienceQueryParams(V.buildOverviewParams(sel, NOW))]);
    assert.equal(new Set(sels.map(k)).size, sels.length);
  });
  test("query contract: page/pageSize/limit are exactly the 05A DTO parameters and within its limits; no unknown param", () => {
    const t = T.trafficQueryParams({ preset: "last_7_days" }, 3);
    assert.deepEqual(t, { preset: "last_7_days", page: "3", pageSize: "10", limit: "10" });
    assert.deepEqual(T.audienceQueryParams({ preset: "custom", from: "2027-03-01", to: "2027-03-05" }), { preset: "custom", from: "2027-03-01", to: "2027-03-05", limit: "10" });
    assert.ok(T.REFERRER_PAGE_SIZE <= 100 && T.TOP_LIMIT <= 50);
    assert.deepEqual(Object.keys(T.trafficQueryParams({ preset: "today" }, 1)).sort(), ["limit", "page", "pageSize", "preset"]);
  });
  test("an invalid / incomplete custom range sends nothing to either section (idle, no stale numbers)", () => {
    const date = V.buildOverviewParams({ preset: "custom", from: "2027-03-05", to: "2027-03-01" }, NOW);
    assert.equal(date, null); assert.equal(T.trafficQueryParams(date, 1), null); assert.equal(T.audienceQueryParams(date), null);
  });
  test("the referrer page resets to 1 when the date selection changes, and a bad page is clamped", () => {
    const key = JSON.stringify({ preset: "last_7_days" });
    assert.equal(T.referrerPageFor({ key, page: 3 }, key), 3);
    assert.equal(T.referrerPageFor({ key, page: 3 }, JSON.stringify({ preset: "today" })), 1);
    assert.equal(T.trafficQueryParams({ preset: "today" }, 0).page, "1"); assert.equal(T.trafficQueryParams({ preset: "today" }, -4).page, "1"); assert.equal(T.trafficQueryParams({ preset: "today" }, NaN).page, "1");
  });
  test("reporting dates are Asia/Dhaka (shared constant and start-date text)", () => {
    assert.equal(V.REPORT_TIMEZONE, "Asia/Dhaka");
    // 20:00Z on the 7th is already the 8th in Dhaka
    assert.match(T.statusMessage({ status: "partial_range", meta: { trackingStartedAt: "2027-03-07T20:00:00.000Z" } }, "x").description, /8 Mar 2027/);
  });
});

describe("SOURCE: wiring, permission, states, scope", () => {
  const dir = "src/app/admin/visitor-analytics/_components/";
  const client = read(`${dir}VisitorAnalyticsClient.tsx`);
  const traffic = read(`${dir}TrafficSourcesSection.tsx`), audience = read(`${dir}AudienceSection.tsx`), frame = read(`${dir}SectionFrame.tsx`), bars = read(`${dir}BreakdownList.tsx`);
  const ui = [traffic, audience, frame, bars, read(`${dir}SummaryCards.tsx`)].join("\n");
  const svc = read("src/services/visitorAnalyticsService.ts"), hooks = read("src/hooks/useVisitorAnalytics.ts"), ep = read("src/lib/endpoints.ts");

  test("exact 05A endpoints, through the existing client; no new dependency", () => {
    assert.match(ep, /visitorsTrafficSources: "\/v1\/analytics\/visitors\/traffic-sources"/);
    assert.match(ep, /visitorsAudience: "\/v1\/analytics\/visitors\/audience"/);
    assert.match(svc, /endpoints\.analytics\.visitorsTrafficSources/); assert.match(svc, /endpoints\.analytics\.visitorsAudience/); assert.match(svc, /import \{ clientApi \}/);
    const deps = Object.keys(JSON.parse(read("package.json")).dependencies);
    for (const d of ["recharts", "chart.js", "react-chartjs-2", "d3", "victory", "@nivo/bar"]) assert.ok(!deps.includes(d), d);
    assert.ok(!/from "(recharts|chart\.js|d3)/.test(ui));
  });
  test("both sections get the SAME date params as the overview and refresh together; Refresh reloads all reports", () => {
    assert.match(client, /<TrafficSourcesSection params=\{params\} enabled=\{!accessLoading && canView\} \/>/);
    assert.match(client, /<AudienceSection params=\{params\} enabled=\{!accessLoading && canView\} \/>/);
    assert.match(client, /const params = useMemo\(\(\) => buildOverviewParams\(sel\), \[sel\]\)/);
    assert.match(client, /invalidateQueries\(\{ queryKey: \[VISITOR_ANALYTICS_KEY\] \}\)/);
    assert.match(client, /DateRangeFilter value=\{sel\} onChange=\{setSel\}/);
  });
  test("permission protection kept: sections render only inside the canView branch, hooks fire only when enabled", () => {
    assert.match(client, /if \(!canView\)[\s\S]*don't have permission/);
    assert.ok(client.indexOf("if (!canView)") < client.indexOf("<TrafficSourcesSection"));
    assert.match(hooks, /enabled: enabled && query !== null/);
    assert.match(read("src/hooks/useVisitorAnalyticsAccess.ts"), /hasPermission\("visitor_analytics\.view"\)/);
  });
  test("hooks: shared caching rules (60 s, no focus refetch, previous range kept while loading, no retry on 4xx), keyed by the request", () => {
    assert.match(hooks, /staleTime: 60_000/); assert.match(hooks, /refetchOnWindowFocus: false/); assert.match(hooks, /placeholderData: keepPreviousData/); assert.match(hooks, /status >= 400 && status < 500/);
    assert.match(hooks, /queryKey: \[VISITOR_ANALYTICS_KEY, "traffic-sources", query\]/); assert.match(hooks, /queryKey: \[VISITOR_ANALYTICS_KEY, "audience", query\]/);
    assert.match(hooks, /trafficQueryParams\(params, page\)/); assert.match(hooks, /audienceQueryParams\(params\)/);
  });
  test("loading, error + Retry, 403/401, refreshing (dimmed + aria-busy) and idle-on-invalid-range are handled per section", () => {
    assert.match(frame, /Skeleton/); assert.match(frame, /isError/); assert.match(frame, /Retry/); assert.match(frame, /onClick=\{onRetry\}/);
    assert.match(frame, /status === 403/); assert.match(frame, /status === 401/); assert.match(frame, /opacity-60/); assert.match(frame, /aria-busy/);
    assert.match(frame, /active && isError/); assert.match(frame, /active && hasData/);
    for (const s of [traffic, audience]) { assert.match(s, /onRetry=\{\(\) => q\.refetch\(\)\}/); assert.match(s, /params === null \? undefined : q\.data/); assert.match(s, /active=\{params !== null\}/); assert.match(s, /q\.isPlaceholderData/); }
  });
  test("empty states exist for lists; status states render the view-model message and gate the data on state === 'ready'", () => {
    assert.match(bars, /Empty/); assert.match(traffic, /No referring websites/); assert.match(traffic, /No UTM-tagged sessions/);
    for (const s of [traffic, audience]) { assert.match(s, /view\.message && <MessageAlert/); assert.match(s, /view\.state === "ready"/); }
  });
  test("missing country data is explained in the UI (not blank, not zero)", () => {
    assert.match(audience, /c\?\.kind === "not_configured"/); assert.match(audience, /country-unavailable/); assert.match(audience, /c\.description/); assert.match(audience, /c\.hint/);
  });
  test("referrer paging: Previous/Next, labelled, disabled at the ends and while fetching; resets via the selection key", () => {
    assert.match(traffic, /Previous referrer domains/); assert.match(traffic, /Next referrer domains/); assert.match(traffic, /!view\.referrers\.hasPrev \|\| q\.isFetching/); assert.match(traffic, /referrerPageFor\(pageState, key\)/);
    assert.match(traffic, /const key = JSON\.stringify\(params\)/);
  });
  test("responsive: grids collapse to one column on mobile; tables scroll inside their own container; long names wrap", () => {
    assert.match(traffic, /grid-cols-1 gap-3 lg:grid-cols-2/); assert.match(audience, /grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3/);
    assert.equal((traffic.match(/overflow-x-auto/g) ?? []).length, 2, "referrers + campaigns tables each in a scroll container");
    assert.match(traffic, /break-all/); assert.match(bars, /break-words/); assert.match(read(`${dir}SummaryCards.tsx`), /grid-cols-2 gap-3 p-0 lg:grid-cols-4/);
  });
  test("accessibility: section headings, table captions + scoped headers, labelled bars, nav labels", () => {
    assert.match(frame, /aria-labelledby/); assert.match(traffic, /<caption className="sr-only">/); assert.match(traffic, /scope="col"/); assert.match(traffic, /scope="row"/);
    assert.match(bars, /role="img"[\s\S]*aria-label=/);
  });
  test("charts are plain CSS bars sized by the view-model's barPct; the components do no arithmetic on API numbers", () => {
    assert.match(bars, /width: `\$\{r\.barPct\}%`/);
    const c = code(ui);
    assert.ok(!/\.reduce\(/.test(c)); assert.ok(!/Math\.(round|floor|ceil)|parseFloat|\s\/\s\d|\*\s100/.test(c), "no percentage math in the components");
  });
  test("privacy: no visitor-level, IP, user-agent or fingerprint fields anywhere in the 05C code", () => {
    const all = code(ui + read("src/lib/visitorTraffic.ts") + svc + hooks);
    assert.ok(!/visitorKey|sessionKey|visitorId|sessionId|userId|emailAddress|customerEmail|ipAddress|userAgent|user-agent|fingerprint/i.test(all));
  });
  test("scope: no export dependency in the service, hooks or sections (05E exports live in ExportMenu / useVisitorExport)", () => {
    const c = code(svc + hooks + ui + read("src/lib/visitorTraffic.ts"));
    assert.ok(!/jspdf|xlsx/i.test(c)); // 05E export is plain CSV built in the browser: no PDF / spreadsheet dependency; the sections themselves still do not export
  });
  test("Phase 04 tracking files untouched", () => {
    for (const f of ["src/lib/visitorTracker.ts", "src/lib/visitorTrackingCore.ts", "src/hooks/usePageViewTracker.ts"]) assert.ok(!/visitorTraffic|visitorAnalytics|visitor-analytics/.test(read(f)), f);
  });
});
