// PHASE 05B - pure helpers of the admin Visitor Analytics overview (no React, no DOM). Tested in tests/p05b.
// The browser NEVER recomputes a total: every number shown is the one the Phase 05A API returned. This file only validates the
// response shape, picks display text and lays out the chart.

export type DataStatus = "ok" | "partial_range" | "no_data_in_range" | "tracking_not_started";
export const DATA_STATUSES: DataStatus[] = ["ok", "partial_range", "no_data_in_range", "tracking_not_started"];

export interface OverviewTotals {
  visitors: number | null;
  sessions: number | null;
  pageViews: number | null;
  newVisitors: number | null;
  returningVisitors: number | null;
  avgSessionDurationSeconds: number | null;
  pagesPerSession: number | null;
}
export interface DailyPoint { date: string; sessions: number | null; visitors: number | null; pageViews: number | null }
export interface OverviewReport {
  range: { preset: string; fromDate: string; toDate: string; days: number; clamped: boolean; timezone: string; utcOffset: string };
  status: DataStatus;
  totals: OverviewTotals;
  daily: DailyPoint[];
  meta: { trackingEnabled: boolean | null; trackingStartedAt: string | null; legacyPageViewsBeforeTracking: number | null };
}

// ------------------------------------------------------------------ date selection

export const PRESET_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7_days", label: "Last 7 days" },
  { value: "last_30_days", label: "Last 30 days" },
  { value: "last_90_days", label: "Last 90 days" },
  { value: "custom", label: "Custom range" },
] as const;
export type PresetValue = (typeof PRESET_OPTIONS)[number]["value"];
export const DEFAULT_PRESET: PresetValue = "last_7_days";
export const REPORT_TIMEZONE = "Asia/Dhaka";
export const MAX_RANGE_DAYS = 366; // same limit as the API (it stays the authority)
export const MIN_DATE = "2024-01-01";

export interface DateSelection { preset: PresetValue; from?: string; to?: string }

/** today's calendar date in Asia/Dhaka (UTC+6, no DST) as YYYY-MM-DD */
export function dhakaToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const dayNumber = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`) / 86_400_000;
const isRealDate = (ymd: string) => YMD.test(ymd) && new Date(`${ymd}T00:00:00Z`).toISOString().slice(0, 10) === ymd;

/** null = valid. Mirrors the API's rules so the user gets the message before a request is made. */
export function validateCustomRange(from: string | undefined, to: string | undefined, now: Date = new Date()): string | null {
  if (!from || !to) return "Choose a start and an end date.";
  if (!isRealDate(from) || !isRealDate(to)) return "Dates must be real calendar dates.";
  if (from < MIN_DATE || to < MIN_DATE) return "Dates before 2024 are not available.";
  if (from > to) return "The start date must not be after the end date.";
  if (from > dhakaToday(now)) return "The start date must not be in the future.";
  if (dayNumber(to) - dayNumber(from) + 1 > MAX_RANGE_DAYS) return `Choose a range of at most ${MAX_RANGE_DAYS} days.`;
  return null;
}

/** The selection every visit starts from, and the one "Reset filters" returns to (Last 7 days, no custom dates). */
export const DEFAULT_SELECTION: DateSelection = { preset: DEFAULT_PRESET };

/** true when the selection already is the default: nothing to reset. A custom range is never the default, even if it spans 7 days. */
export const isDefaultSelection = (sel: DateSelection): boolean => sel.preset === DEFAULT_PRESET;

/**
 * Whether a calendar day may be picked in the custom range picker. `anchor` is the first day already picked (while the second is
 * being chosen): the other end must then stay inside the API's maximum span, so an over-long range cannot even be selected.
 * Mirrors validateCustomRange (the single source of the rules); the API remains the authority.
 */
export function isDateSelectable(ymd: string, anchor: string | null | undefined, now: Date = new Date()): boolean {
  if (!isRealDate(ymd) || ymd < MIN_DATE || ymd > dhakaToday(now)) return false;
  if (anchor && isRealDate(anchor) && Math.abs(dayNumber(ymd) - dayNumber(anchor)) + 1 > MAX_RANGE_DAYS) return false;
  return true;
}

/** Query params for the API, or null when nothing may be requested yet (custom range incomplete / invalid). */
export function buildOverviewParams(sel: DateSelection, now: Date = new Date()): Record<string, string> | null {
  if (sel.preset !== "custom") return { preset: sel.preset };
  if (validateCustomRange(sel.from, sel.to, now)) return null;
  return { preset: "custom", from: sel.from as string, to: sel.to as string };
}

// ------------------------------------------------------------------ response parsing (shape check only, no arithmetic)

const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Accepts the API body in either { success, data: <report> } or <report> form. Throws on an unusable response. */
export function parseOverviewResponse(raw: unknown): OverviewReport {
  const outer = raw as { data?: unknown } | null;
  const rep = (outer && typeof outer === "object" && "range" in (outer as object) ? outer : (outer as { data?: unknown })?.data) as Record<string, any> | undefined;
  if (!rep || typeof rep !== "object" || !rep.range || !rep.data || !rep.meta) throw new Error("Unexpected analytics response");
  const status = rep.status as DataStatus;
  if (!DATA_STATUSES.includes(status)) throw new Error("Unexpected analytics status");
  const t = rep.data.totals ?? {};
  const daily: unknown = rep.data.daily;
  if (!Array.isArray(daily)) throw new Error("Unexpected analytics series");
  return {
    range: {
      preset: String(rep.range.preset), fromDate: String(rep.range.fromDate), toDate: String(rep.range.toDate), days: Number(rep.range.days),
      clamped: !!rep.range.clamped, timezone: String(rep.range.timezone ?? REPORT_TIMEZONE), utcOffset: String(rep.range.utcOffset ?? "+06:00"),
    },
    status,
    totals: {
      visitors: numOrNull(t.visitors), sessions: numOrNull(t.sessions), pageViews: numOrNull(t.pageViews), newVisitors: numOrNull(t.newVisitors),
      returningVisitors: numOrNull(t.returningVisitors), avgSessionDurationSeconds: numOrNull(t.avgSessionDurationSeconds), pagesPerSession: numOrNull(t.pagesPerSession),
    },
    daily: daily.map((d: any) => ({ date: String(d?.date), sessions: numOrNull(d?.sessions), visitors: numOrNull(d?.visitors), pageViews: numOrNull(d?.pageViews) })),
    meta: {
      trackingEnabled: typeof rep.meta.trackingEnabled === "boolean" ? rep.meta.trackingEnabled : null,
      trackingStartedAt: typeof rep.meta.trackingStartedAt === "string" ? rep.meta.trackingStartedAt : null,
      legacyPageViewsBeforeTracking: numOrNull(rep.meta.legacy?.pageViewsBeforeTracking),
    },
  };
}

// ------------------------------------------------------------------ formatting (display only)

export const UNAVAILABLE = "—";

/** null -> "—" (unavailable); 0 -> "0". Never the other way round. */
export const formatCount = (n: number | null | undefined): string => (n === null || n === undefined ? UNAVAILABLE : n.toLocaleString("en-US"));

export function formatDecimal(n: number | null | undefined, digits = 1): string {
  return n === null || n === undefined ? UNAVAILABLE : n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** seconds -> "1h 05m", "3m 08s", "42s" (display rounding to whole seconds only); null -> "—" */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return UNAVAILABLE;
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(r).padStart(2, "0")}s`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2027-03-04" -> "4 Mar" (or "4 Mar 2027" with year) */
export function formatDayLabel(ymd: string, withYear = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return `${+m[3]} ${MONTHS[+m[2] - 1]}${withYear ? ` ${m[1]}` : ""}`;
}

/** an ISO instant -> the Asia/Dhaka calendar day it falls on, e.g. "9 Mar 2027" */
export function formatDhakaDate(iso: string | null): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return formatDayLabel(new Date(t + 6 * 3_600_000).toISOString().slice(0, 10), true);
}

export const formatRange = (r: OverviewReport["range"]) =>
  r.fromDate === r.toDate ? formatDayLabel(r.fromDate, true) : `${formatDayLabel(r.fromDate, true)} – ${formatDayLabel(r.toDate, true)}`;

// ------------------------------------------------------------------ status notices

export interface Notice { kind: "info" | "warning"; title: string; description: string }

/** Everything the page must tell the admin about data quality. Order = display order. */
export function statusNotices(report: OverviewReport): Notice[] {
  const out: Notice[] = [];
  const started = formatDhakaDate(report.meta.trackingStartedAt);
  if (report.meta.trackingEnabled === false) {
    out.push({ kind: "warning", title: "Visitor tracking is currently switched off", description: "No new visits are being recorded. Earlier data is still shown for periods that were tracked." });
  }
  if (report.status === "tracking_not_started") {
    out.push({
      kind: "warning",
      title: "Tracking had not started in this period",
      description: `Visitor figures are unavailable for these dates (they are not zero).${started ? ` Tracking began on ${started}.` : " No visit has been recorded yet."}`,
    });
  } else if (report.status === "partial_range") {
    out.push({
      kind: "info",
      title: "Tracking started partway through this period",
      description: `${started ? `Tracking began on ${started}. ` : ""}Days before that are unavailable and are not counted as zero; the totals below cover only the tracked part of the period.`,
    });
  } else if (report.status === "no_data_in_range") {
    out.push({ kind: "info", title: "No visits recorded in this period", description: "Tracking was running, so these zeros are real: nobody visited in the selected dates." });
  }
  if (report.range.clamped) {
    out.push({ kind: "info", title: "End date adjusted", description: `The end date was set to today (${formatDayLabel(report.range.toDate, true)}) because the selected date is in the future.` });
  }
  return out;
}

/** The legacy (pre-tracking) page-view history is a SEPARATE figure and is never added to any total. null = nothing to show. */
export function legacyHistory(report: OverviewReport): { pageViews: number } | null {
  const n = report.meta.legacyPageViewsBeforeTracking;
  return n !== null && n > 0 ? { pageViews: n } : null;
}

export const isUnavailable = (status: DataStatus) => status === "tracking_not_started";

export interface MetricCard { key: keyof OverviewTotals; title: string; value: string; hint: string; exact: number | null }

export function buildMetricCards(report: OverviewReport): MetricCard[] {
  const t = report.totals;
  const na = isUnavailable(report.status);
  const unavailableHint = "Unavailable: tracking had not started";
  return [
    { key: "visitors", title: "Total visitors", value: formatCount(t.visitors), exact: t.visitors, hint: na ? unavailableHint : "Unique visitors with a session in the period" },
    { key: "sessions", title: "Total sessions", value: formatCount(t.sessions), exact: t.sessions, hint: na ? unavailableHint : "Visits (a visit ends after a period of inactivity)" },
    { key: "pageViews", title: "Total page views", value: formatCount(t.pageViews), exact: t.pageViews, hint: na ? unavailableHint : "Pages viewed in the period" },
    { key: "newVisitors", title: "New visitors", value: formatCount(t.newVisitors), exact: t.newVisitors, hint: na ? unavailableHint : "First visit in the period" },
    { key: "returningVisitors", title: "Returning visitors", value: formatCount(t.returningVisitors), exact: t.returningVisitors, hint: na ? unavailableHint : "Visited before, and again in the period" },
    {
      key: "avgSessionDurationSeconds", title: "Avg. session duration", value: formatDuration(t.avgSessionDurationSeconds), exact: t.avgSessionDurationSeconds,
      hint: na ? unavailableHint : t.avgSessionDurationSeconds === null ? "No session with a page view yet" : "Average time per visit",
    },
    {
      key: "pagesPerSession", title: "Pages per session", value: formatDecimal(t.pagesPerSession), exact: t.pagesPerSession,
      hint: na ? unavailableHint : t.pagesPerSession === null ? "No session with a page view yet" : "Average pages viewed per visit",
    },
  ];
}

// ------------------------------------------------------------------ daily chart model

export const SERIES = [
  { key: "visitors", label: "Visitors", color: "#2563eb", dash: "" },
  { key: "sessions", label: "Sessions", color: "#d97706", dash: "6 4" },
  { key: "pageViews", label: "Page views", color: "#059669", dash: "2 3" },
] as const;
export type SeriesKey = (typeof SERIES)[number]["key"];

/** 0..max "nice" axis: 1, 2, 5 x 10^k; never below 1 so an all-zero chart still has an axis */
export function niceMax(max: number): number {
  if (!Number.isFinite(max) || max <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const f = max / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
}

export interface ChartGeometry {
  width: number; height: number;
  pad: { top: number; right: number; bottom: number; left: number };
  yMax: number;
  yTicks: { value: number; y: number }[];
  xs: number[];
  labelEvery: number;
  /** one entry per series: line segments (a null day BREAKS the line: nothing is interpolated across missing data) + the points */
  series: Record<SeriesKey, { segments: string[]; points: { i: number; x: number; y: number; value: number }[] }>;
  /** true when no day carries any value (every point is null): show "no data", not an empty axis of zeros */
  allNull: boolean;
}

export function computeChart(daily: DailyPoint[], width: number, height: number): ChartGeometry {
  const narrow = width < 520;
  const pad = { top: 12, right: narrow ? 10 : 16, bottom: 28, left: narrow ? 36 : 46 };
  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = Math.max(1, height - pad.top - pad.bottom);
  const n = daily.length;
  const values = daily.flatMap((d) => SERIES.map((s) => d[s.key])).filter((v): v is number => v !== null);
  const yMax = niceMax(values.length ? Math.max(...values) : 0);
  const xAt = (i: number) => pad.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const yAt = (v: number) => pad.top + innerH - (v / yMax) * innerH;
  const xs = daily.map((_, i) => xAt(i));
  const series = {} as ChartGeometry["series"];
  for (const s of SERIES) {
    const segments: string[] = [];
    const points: ChartGeometry["series"][SeriesKey]["points"] = [];
    let cur: string[] = [];
    daily.forEach((d, i) => {
      const v = d[s.key];
      if (v === null) {
        if (cur.length) segments.push(cur.join(" "));
        cur = [];
        return;
      }
      const x = Math.round(xAt(i) * 10) / 10, y = Math.round(yAt(v) * 10) / 10;
      cur.push(`${cur.length ? "L" : "M"}${x},${y}`);
      points.push({ i, x, y, value: v });
    });
    if (cur.length) segments.push(cur.join(" "));
    series[s.key] = { segments, points };
  }
  const yTicks = [0, 1, 2, 3, 4].map((k) => ({ value: (yMax * k) / 4, y: yAt((yMax * k) / 4) }));
  // keep x labels readable: roughly one every 56 px (at least every day when there is room)
  const maxLabels = Math.max(2, Math.floor(innerW / 56));
  const labelEvery = Math.max(1, Math.ceil(n / maxLabels));
  return { width, height, pad, yMax, yTicks, xs, labelEvery, series, allNull: values.length === 0 };
}

export interface TooltipRow { label: string; color: string; value: string }
export function tooltipFor(d: DailyPoint): { title: string; rows: TooltipRow[] } {
  return {
    title: formatDayLabel(d.date, true),
    rows: SERIES.map((s) => ({ label: s.label, color: s.color, value: d[s.key] === null ? "No data" : formatCount(d[s.key]) })),
  };
}

/** which x labels to draw: every `labelEvery`-th day; the last day too when it does not crowd the previous label (>= 44 px) */
export function visibleLabelIndexes(xs: number[], labelEvery: number): number[] {
  const out: number[] = [];
  xs.forEach((_, i) => { if (i % labelEvery === 0) out.push(i); });
  const last = xs.length - 1;
  if (last > 0 && !out.includes(last) && xs[last] - xs[out[out.length - 1]] >= 44) out.push(last);
  return out;
}

// ------------------------------------------------------------------ PHASE 05E: plain-language guide shown on the dashboard

/** What the numbers mean, for a store owner. Wording follows docs/05A (definitions); shown in "How to read these numbers". */
export const ABOUT_NUMBERS: { term: string; text: string }[] = [
  { term: "Visitors and sessions", text: "A visitor is a browser that came to your store. A session is one visit; it ends after a period of inactivity, so one visitor can have several sessions." },
  { term: "New and returning visitors", text: "New visitors had their first visit in the selected period. Returning visitors had been here before. Someone who clears their browser data counts as new again." },
  { term: "Daily numbers vs. the period total", text: "A visitor active on three days is counted once in the period total but once on each of those days, so the daily numbers do not add up to the total." },
  { term: "Dashes (—) and zeros", text: "A dash means the figure is unavailable (for example, tracking had not started or nothing could be measured). A 0 is a real zero: tracking was running and nothing happened." },
  { term: "Earlier history", text: "Detailed tracking began on a specific date. Days before it are not counted as zero. Older page counts from before tracking are shown separately and never added to these figures." },
  { term: "Dates and time zone", text: "Every day starts and ends at midnight in Asia/Dhaka (UTC+6). All sections and CSV exports use the period selected at the top." },
  { term: "Orders and revenue", text: "Completed orders here are counted from storefront tracking, once per order. For sales and revenue figures use the Orders reports." },
  { term: "CSV exports", text: "Exports contain totals only: no visitor, session, customer or IP details. If a list is longer than the report allows, the file is marked PARTIAL in its name and on screen." },
];
