// PHASE 05C - pure helpers of the admin Visitor Analytics "Traffic sources" and "Audience" sections (no React, no DOM).
// Tested in tests/p05c. Data comes ONLY from the Phase 05A endpoints `/analytics/visitors/traffic-sources` and `/analytics/visitors/audience`.
// The browser never re-aggregates: counts and `share` are the API's. The only arithmetic here is a SAFE ratio for rows the API sends
// without a share (campaigns, the "unknown country" remainder), which returns null (shown as "—") whenever the basis is missing or not
// plausible, never 0 and never above 100.
import type { DataStatus, OverviewReport } from "./visitorAnalytics";

const STATUSES: readonly string[] = ["ok", "partial_range", "no_data_in_range", "tracking_not_started"];
export const UNAVAILABLE = "—";
export const TOP_LIMIT = 10; // short ranked lists (campaigns, countries): the API allows up to 50
export const REFERRER_PAGE_SIZE = 10; // referrer domains are paged by the API

// ------------------------------------------------------------------ request params (shared date selection)

/** Traffic-sources query: the SAME date params as the overview (so one date change refreshes every section) + referrer paging + top-N. null = idle. */
export function trafficQueryParams(dateParams: Record<string, string> | null, page: number): Record<string, string> | null {
  return dateParams === null ? null : { ...dateParams, page: String(Math.max(1, Math.floor(page) || 1)), pageSize: String(REFERRER_PAGE_SIZE), limit: String(TOP_LIMIT) };
}
export function audienceQueryParams(dateParams: Record<string, string> | null): Record<string, string> | null {
  return dateParams === null ? null : { ...dateParams, limit: String(TOP_LIMIT) };
}
/** The referrer page belongs to ONE date selection: any other selection starts again on page 1. */
export function referrerPageFor(state: { key: string; page: number }, key: string): number {
  return state.key === key ? state.page : 1;
}

// ------------------------------------------------------------------ response models (exactly the 05A fields)

export interface CategoryRow { key: string; sessions: number | null; visitors: number | null; share: number | null }
export interface ReferrerRow { domain: string; sessions: number | null; visitors: number | null; share: number | null }
export interface CampaignRow { source: string | null; medium: string | null; campaign: string | null; sessions: number | null; visitors: number | null }
export interface CountryRow { country: string | null; sessions: number | null; visitors: number | null; share: number | null }
export interface PageMeta { page: number; pageSize: number; total: number; totalPages: number }

interface ReportBase {
  range: OverviewReport["range"];
  status: DataStatus;
  meta: { trackingEnabled: boolean | null; trackingStartedAt: string | null };
}
export interface TrafficReport extends ReportBase {
  totalSessions: number | null;
  channels: CategoryRow[];
  referrerDomains: { items: ReferrerRow[] } & PageMeta;
  campaigns: CampaignRow[];
}
export interface AudienceReport extends ReportBase {
  totalSessions: number | null;
  devices: CategoryRow[];
  browsers: CategoryRow[];
  operatingSystems: CategoryRow[];
  countries: { available: boolean; items: CountryRow[]; unknownSessions: number | null };
}

// ------------------------------------------------------------------ parsing (shape check only)

const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const arr = (v: unknown, what: string): any[] => {
  if (!Array.isArray(v)) throw new Error(`Unexpected analytics ${what}`);
  return v;
};

function envelope(raw: unknown): ReportBase & { data: Record<string, any> } {
  const outer = raw as Record<string, any> | null;
  const rep = (outer && typeof outer === "object" && "range" in outer ? outer : outer?.data) as Record<string, any> | undefined;
  if (!rep || typeof rep !== "object" || !rep.range || !rep.data || typeof rep.data !== "object" || !rep.meta) throw new Error("Unexpected analytics response");
  const status = rep.status as DataStatus;
  if (!STATUSES.includes(status)) throw new Error("Unexpected analytics status");
  return {
    range: {
      preset: String(rep.range.preset), fromDate: String(rep.range.fromDate), toDate: String(rep.range.toDate), days: Number(rep.range.days),
      clamped: !!rep.range.clamped, timezone: String(rep.range.timezone ?? "Asia/Dhaka"), utcOffset: String(rep.range.utcOffset ?? "+06:00"),
    },
    status,
    meta: {
      trackingEnabled: typeof rep.meta.trackingEnabled === "boolean" ? rep.meta.trackingEnabled : null,
      trackingStartedAt: typeof rep.meta.trackingStartedAt === "string" ? rep.meta.trackingStartedAt : null,
    },
    data: rep.data,
  };
}

const category = (r: any): CategoryRow => ({ key: typeof r?.key === "string" && r.key !== "" ? r.key : "unknown", sessions: numOrNull(r?.sessions), visitors: numOrNull(r?.visitors), share: numOrNull(r?.share) });

/** Accepts the API body in either { success, data: <report> } or <report> form. Throws on an unusable response. */
export function parseTrafficResponse(raw: unknown): TrafficReport {
  const { data: d, ...base } = envelope(raw);
  const rd = d.referrerDomains;
  if (!rd || typeof rd !== "object") throw new Error("Unexpected analytics referrer list");
  const items = arr(rd.items, "referrer list").map((r): ReferrerRow => ({ domain: String(r?.domain ?? ""), sessions: numOrNull(r?.sessions), visitors: numOrNull(r?.visitors), share: numOrNull(r?.share) }));
  return {
    ...base,
    totalSessions: numOrNull(d.totalSessions),
    channels: arr(d.channels, "channels").map(category),
    referrerDomains: {
      items,
      page: numOrNull(rd.page) ?? 1,
      pageSize: numOrNull(rd.pageSize) ?? REFERRER_PAGE_SIZE,
      total: numOrNull(rd.total) ?? items.length,
      totalPages: Math.max(1, numOrNull(rd.totalPages) ?? 1),
    },
    campaigns: arr(d.campaigns, "campaigns").map((c): CampaignRow => ({ source: strOrNull(c?.source), medium: strOrNull(c?.medium), campaign: strOrNull(c?.campaign), sessions: numOrNull(c?.sessions), visitors: numOrNull(c?.visitors) })),
  };
}

export function parseAudienceResponse(raw: unknown): AudienceReport {
  const { data: d, ...base } = envelope(raw);
  const c = d.countries;
  if (!c || typeof c !== "object") throw new Error("Unexpected analytics countries");
  return {
    ...base,
    totalSessions: numOrNull(d.totalSessions),
    devices: arr(d.devices, "devices").map(category),
    browsers: arr(d.browsers, "browsers").map(category),
    operatingSystems: arr(d.operatingSystems, "operating systems").map(category),
    countries: {
      available: c.available === true,
      items: arr(c.items ?? [], "country list").map((r): CountryRow => ({ country: strOrNull(r?.country), sessions: numOrNull(r?.sessions), visitors: numOrNull(r?.visitors), share: numOrNull(r?.share) })),
      unknownSessions: numOrNull(c.unknownSessions),
    },
  };
}

// ------------------------------------------------------------------ safe numbers and formatting

/** part / whole as 0..100, or null when it cannot be stated honestly: a missing/zero/negative basis, a missing part, or a part above the whole. */
export function safePercent(part: number | null | undefined, whole: number | null | undefined): number | null {
  if (typeof part !== "number" || typeof whole !== "number" || !Number.isFinite(part) || !Number.isFinite(whole)) return null;
  if (whole <= 0 || part < 0 || part > whole) return null;
  return (part / whole) * 100;
}

/** The API's `share` (a 0..1 ratio) when it sent a usable one, otherwise a safe ratio of the counts. null = unknown, shown as "—". */
export function sharePercent(share: number | null | undefined, sessions: number | null | undefined, total: number | null | undefined): number | null {
  if (typeof share === "number" && Number.isFinite(share) && share >= 0 && share <= 1) return share * 100;
  return safePercent(sessions, total);
}

export const formatCount = (n: number | null | undefined): string => (n === null || n === undefined ? UNAVAILABLE : n.toLocaleString("en-US"));

/** null -> "—"; 0 -> "0.0%"; a positive value that would round to 0.0 -> "<0.1%" (never a misleading 0%) */
export function formatPercent(p: number | null | undefined): string {
  if (p === null || p === undefined || !Number.isFinite(p)) return UNAVAILABLE;
  if (p > 0 && p < 0.05) return "<0.1%";
  return `${p.toFixed(1)}%`;
}

const KNOWN_LABELS: Record<string, string> = {
  direct: "Direct", organic: "Organic search", referral: "Referral", campaign: "Campaign", social: "Social", email: "Email", paid: "Paid", unknown: "Unknown",
  desktop: "Desktop", mobile: "Mobile", tablet: "Tablet", ios: "iOS", macos: "macOS", chromeos: "ChromeOS", android: "Android", windows: "Windows", linux: "Linux", other: "Other",
};

/** display text for a category key (channel, device, browser, OS). Unknown future keys are kept, tidied ("paid_social" -> "Paid social"), never dropped. */
export function categoryLabel(key: string): string {
  const k = key.trim();
  if (!k) return "Unknown";
  const known = KNOWN_LABELS[k.toLowerCase()];
  if (known) return known;
  if (/^[a-z0-9_-]+$/.test(k)) { const t = k.replace(/[_-]+/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); }
  return k; // already a proper name such as "Samsung Internet"
}

let regionNames: Intl.DisplayNames | null | undefined;
/** "BD" -> "Bangladesh". Anything that is not a 2-letter region code, or that the runtime cannot name, is shown as given. null -> "Unknown". */
export function countryLabel(code: string | null): string {
  if (!code) return "Unknown";
  if (!/^[A-Za-z]{2}$/.test(code)) return code;
  const upper = code.toUpperCase();
  try {
    if (regionNames === undefined) regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
    const name = regionNames?.of(upper);
    return name && name !== upper ? `${name} (${upper})` : upper;
  } catch {
    return upper;
  }
}

export function campaignLabel(c: CampaignRow): string {
  return c.campaign ?? "(not set)";
}

// ------------------------------------------------------------------ section state

/** unavailable = cannot be known (tracking had not started / no usable total); empty = tracked, genuinely nothing; ready = show data */
export type SectionState = "unavailable" | "empty" | "ready";

export function sectionState(status: DataStatus, totalSessions: number | null): SectionState {
  if (status === "tracking_not_started") return "unavailable";
  if (status === "no_data_in_range") return "empty";
  if (totalSessions === null) return "unavailable";
  return totalSessions > 0 ? "ready" : "empty";
}

export interface SectionMessage { kind: "info" | "warning"; title: string; description: string }

const startedText = (iso: string | null) => {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return null;
  const ymd = new Date(t + 6 * 3_600_000).toISOString().slice(0, 10); // Asia/Dhaka calendar day (UTC+6)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd) as RegExpExecArray;
  return `${+m[3]} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m[2] - 1]} ${m[1]}`;
};

/** What the section says instead of (or beside) its data for each tracking status. null = nothing to add. */
export function statusMessage(report: ReportBase, section: string): SectionMessage | null {
  const started = startedText(report.meta.trackingStartedAt);
  if (report.status === "tracking_not_started") {
    return { kind: "warning", title: `${section} is unavailable for this period`, description: `Visitor tracking had not started in these dates, so there is nothing to report (this is not zero).${started ? ` Tracking began on ${started}.` : " No visit has been recorded yet."}` };
  }
  if (report.status === "no_data_in_range") {
    return { kind: "info", title: "No visits recorded in this period", description: "Tracking was running, so this is a real zero: no sessions started in the selected dates." };
  }
  if (report.status === "partial_range") {
    return { kind: "info", title: "Partial period", description: `${started ? `Tracking began on ${started}. ` : ""}These figures cover only the tracked part of the period; earlier days are missing, not zero.` };
  }
  return null;
}

// ------------------------------------------------------------------ breakdown rows (bars)

export interface BreakdownRow {
  key: string; label: string;
  sessions: number | null; visitors: number | null; percent: number | null;
  sessionsText: string; visitorsText: string; percentText: string;
  /** bar width, 0..100; 0 when the share is unknown (an unknown share is never drawn as a bar) */
  barPct: number;
}

const clampBar = (p: number | null) => (p === null ? 0 : Math.min(100, Math.max(0, Math.round(p * 10) / 10)));

export function buildBreakdown(rows: CategoryRow[], total: number | null): BreakdownRow[] {
  return rows.map((r) => {
    const percent = sharePercent(r.share, r.sessions, total);
    return { key: r.key, label: categoryLabel(r.key), sessions: r.sessions, visitors: r.visitors, percent, sessionsText: formatCount(r.sessions), visitorsText: formatCount(r.visitors), percentText: formatPercent(percent), barPct: clampBar(percent) };
  });
}

/** the row with the most sessions (first on a tie); null when no row has a positive count. The API already sorts, but this does not rely on it. */
export function topRow<T extends { sessions: number | null }>(rows: T[]): T | null {
  let best: T | null = null;
  for (const r of rows) if (r.sessions !== null && r.sessions > 0 && (best === null || r.sessions > (best.sessions as number))) best = r;
  return best;
}

export interface SummaryCard { key: string; title: string; value: string; hint: string }

// ------------------------------------------------------------------ traffic view model

export interface ReferrerView {
  rows: { domain: string; sessionsText: string; visitorsText: string; percentText: string; barPct: number }[];
  page: number; totalPages: number; total: number; rangeText: string; hasPrev: boolean; hasNext: boolean;
}
export interface CampaignViewRow { label: string; source: string; medium: string; sessionsText: string; visitorsText: string; percentText: string }

export interface TrafficView {
  state: SectionState;
  message: SectionMessage | null;
  summary: SummaryCard[];
  channels: BreakdownRow[];
  referrers: ReferrerView;
  campaigns: CampaignViewRow[];
}

export function buildTrafficView(report: TrafficReport): TrafficView {
  const state = sectionState(report.status, report.totalSessions);
  const total = report.totalSessions;
  const channels = state === "ready" ? buildBreakdown(report.channels, total) : [];
  const top = topRow(channels);
  const campaignRow = channels.find((c) => c.key === "campaign");
  const rd = report.referrerDomains;
  const first = rd.items.length ? (rd.page - 1) * rd.pageSize + 1 : 0;
  const summary: SummaryCard[] = state === "ready" ? [
    { key: "totalSessions", title: "Sessions in period", value: formatCount(total), hint: "Every session counted once, whatever its channel" },
    { key: "topChannel", title: "Top channel", value: top ? top.label : UNAVAILABLE, hint: top ? `${top.sessionsText} sessions · ${top.percentText}` : "No channel has any sessions" },
    { key: "referrerDomains", title: "Referring domains", value: formatCount(rd.total), hint: "Distinct websites that sent visitors" },
    { key: "campaignSessions", title: "Campaign sessions", value: campaignRow ? campaignRow.sessionsText : UNAVAILABLE, hint: campaignRow ? `${campaignRow.percentText} of all sessions (tagged with UTM)` : "Not reported" },
  ] : [];
  return {
    state,
    message: statusMessage(report, "Traffic sources"),
    summary,
    channels,
    referrers: {
      rows: state === "ready" ? rd.items.map((r) => {
        const percent = sharePercent(r.share, r.sessions, total);
        return { domain: r.domain || "(unknown)", sessionsText: formatCount(r.sessions), visitorsText: formatCount(r.visitors), percentText: formatPercent(percent), barPct: clampBar(percent) };
      }) : [],
      page: rd.page, totalPages: rd.totalPages, total: rd.total,
      rangeText: first ? `${formatCount(first)}–${formatCount(first + rd.items.length - 1)} of ${formatCount(rd.total)}` : "0 of 0",
      hasPrev: rd.page > 1, hasNext: rd.page < rd.totalPages,
    },
    campaigns: state === "ready" ? report.campaigns.map((c) => ({
      label: campaignLabel(c), source: c.source ?? "(not set)", medium: c.medium ?? "(not set)",
      sessionsText: formatCount(c.sessions), visitorsText: formatCount(c.visitors), percentText: formatPercent(safePercent(c.sessions, total)),
    })) : [],
  };
}

// ------------------------------------------------------------------ audience view model

export type CountryView =
  | { kind: "hidden" }
  | { kind: "not_configured"; title: string; description: string; hint: string }
  | { kind: "ready"; rows: BreakdownRow[]; unknown: { sessionsText: string; percentText: string } | null; note: string };

export interface AudienceView {
  state: SectionState;
  message: SectionMessage | null;
  summary: SummaryCard[];
  devices: BreakdownRow[];
  browsers: BreakdownRow[];
  operatingSystems: BreakdownRow[];
  countries: CountryView;
}

/**
 * Country data exists only when the server trusts a CDN country header. The "not configured" explanation is shown ONLY when the
 * period has sessions (so it is not confused with "tracking had not started" or "no visits"); in those cases the section message says why.
 */
export function buildCountries(report: AudienceReport, state: SectionState): CountryView {
  if (state !== "ready") return { kind: "hidden" };
  const c = report.countries;
  if (!c.available) {
    return {
      kind: "not_configured",
      title: "Country data is not available",
      description: "Countries are recorded only when a trusted CDN country header (for example from Cloudflare) is configured on the server. Until then no country is stored, so none is shown and nothing is guessed from IP addresses.",
      hint: "Ask whoever manages hosting to enable VISITOR_TRACKING_TRUST_COUNTRY_HEADER behind a CDN that sets the header. Sessions recorded before it is enabled stay without a country.",
    };
  }
  const total = report.totalSessions;
  const rows = c.items.map((r): BreakdownRow => {
    const percent = sharePercent(r.share, r.sessions, total);
    return { key: r.country ?? "unknown", label: countryLabel(r.country), sessions: r.sessions, visitors: r.visitors, percent, sessionsText: formatCount(r.sessions), visitorsText: formatCount(r.visitors), percentText: formatPercent(percent), barPct: clampBar(percent) };
  });
  const u = c.unknownSessions;
  return {
    kind: "ready",
    rows,
    unknown: u !== null && u > 0 ? { sessionsText: formatCount(u), percentText: formatPercent(safePercent(u, total)) } : null,
    note: `Top ${TOP_LIMIT} countries by sessions. Percentages are of all sessions in the period.`,
  };
}

export function buildAudienceView(report: AudienceReport): AudienceView {
  const state = sectionState(report.status, report.totalSessions);
  const total = report.totalSessions;
  const ready = state === "ready";
  const devices = ready ? buildBreakdown(report.devices, total) : [];
  const browsers = ready ? buildBreakdown(report.browsers, total) : [];
  const operatingSystems = ready ? buildBreakdown(report.operatingSystems, total) : [];
  const card = (key: string, title: string, rows: BreakdownRow[]): SummaryCard => {
    const t = topRow(rows);
    return { key, title, value: t ? t.label : UNAVAILABLE, hint: t ? `${t.sessionsText} sessions · ${t.percentText}` : "No sessions" };
  };
  return {
    state,
    message: statusMessage(report, "Audience"),
    summary: ready ? [
      { key: "totalSessions", title: "Sessions in period", value: formatCount(total), hint: "Each session has one device, browser and OS" },
      card("topDevice", "Top device", devices), card("topBrowser", "Top browser", browsers), card("topOs", "Top operating system", operatingSystems),
    ] : [],
    devices, browsers, operatingSystems,
    countries: buildCountries(report, state),
  };
}

// =====================================================================================================================
// PHASE 05D - Page analytics (`/analytics/visitors/pages`, `/pages/landing`, `/pages/exit`) and Event analytics (`/analytics/visitors/events`).
// Same rules as above: counts come from the API; the only arithmetic is a display SCALE for bars (relative to the largest value shown).
// Revenue is never shown: `orders.clientReportedValue` is deliberately not parsed (the Orders system is the revenue source).
// =====================================================================================================================

export const PAGES_PAGE_SIZE = 10;
export type PageKind = "popular" | "landing" | "exit";
export const PAGE_KINDS: PageKind[] = ["popular", "landing", "exit"];

export interface PopularPageRow { path: string; pageViews: number | null; sessions: number | null; avgActiveSeconds: number | null; measuredViews: number | null }
export interface EntryPageRow { path: string; sessions: number | null; avgSessionDurationSeconds: number | null }
export interface PopularPagesReport extends ReportBase { items: PopularPageRow[]; paging: PageMeta }
export interface EntryPagesReport extends ReportBase { items: EntryPageRow[]; paging: PageMeta }

export const EVENT_TYPES = ["product_view", "product_click", "search", "category_navigation", "add_to_cart", "remove_from_cart", "checkout_started", "order_created", "order_completed", "banner_click", "product_compare", "scroll_depth", "outbound_click", "cta_click"] as const;
export interface EventTotalRow { type: string; events: number | null; sessions: number | null }
export interface ProductRow { productId: string; name: string | null; events: number | null; sessions: number | null }
export interface SearchTermRow { term: string; searches: number | null; sessions: number | null; noResultSearches: number | null; avgResults: number | null }
export interface BannerRow { placement: string | null; bannerId: string | null; clicks: number | null; sessions: number | null }
export interface FunnelData { sessionsWithProductView: number | null; sessionsWithAddToCart: number | null; sessionsWithCheckoutStarted: number | null; sessionsWithOrderCreatedSignal: number | null; checkoutToOrderCreatedSignalRate: number | null }
export interface EventsReport extends ReportBase {
  totals: EventTotalRow[];
  /** Storewide order/payment figures from persisted orders and payment ledger records; not visitor-attributed. */
  orders: { created: number | null; confirmed: number | null; paid: number | null; partiallyPaid: number | null; paidRevenue: number | null } | null;
  funnel: FunnelData | null;
  topViewedProducts: ProductRow[];
  topClickedProducts: ProductRow[];
  searchTerms: SearchTermRow[];
  banners: BannerRow[];
}

// ------------------------------------------------------------------ request params

/** Page lists: the SAME date params as every other section + this list's own page. null = idle. */
export function pagesQueryParams(dateParams: Record<string, string> | null, page: number): Record<string, string> | null {
  return dateParams === null ? null : { ...dateParams, page: String(Math.max(1, Math.floor(page) || 1)), pageSize: String(PAGES_PAGE_SIZE) };
}
export function eventsQueryParams(dateParams: Record<string, string> | null): Record<string, string> | null {
  return dateParams === null ? null : { ...dateParams, limit: String(TOP_LIMIT) };
}

// ------------------------------------------------------------------ parsing

function pageMeta(d: Record<string, any>, count: number): PageMeta {
  return {
    page: numOrNull(d.page) ?? 1,
    pageSize: numOrNull(d.pageSize) ?? PAGES_PAGE_SIZE,
    total: numOrNull(d.total) ?? count,
    totalPages: Math.max(1, numOrNull(d.totalPages) ?? 1),
  };
}

export function parsePopularPagesResponse(raw: unknown): PopularPagesReport {
  const { data: d, ...base } = envelope(raw);
  const items = arr(d.items, "page list").map((r): PopularPageRow => ({
    path: typeof r?.path === "string" ? r.path : "", pageViews: numOrNull(r?.pageViews), sessions: numOrNull(r?.sessions),
    avgActiveSeconds: numOrNull(r?.avgActiveSeconds), measuredViews: numOrNull(r?.measuredViews),
  }));
  return { ...base, items, paging: pageMeta(d, items.length) };
}

export function parseEntryPagesResponse(raw: unknown): EntryPagesReport {
  const { data: d, ...base } = envelope(raw);
  const items = arr(d.items, "page list").map((r): EntryPageRow => ({
    path: typeof r?.path === "string" ? r.path : "", sessions: numOrNull(r?.sessions), avgSessionDurationSeconds: numOrNull(r?.avgSessionDurationSeconds),
  }));
  return { ...base, items, paging: pageMeta(d, items.length) };
}

const product = (r: any): ProductRow => ({ productId: typeof r?.productId === "string" ? r.productId : "", name: strOrNull(r?.name), events: numOrNull(r?.events), sessions: numOrNull(r?.sessions) });

export function parseEventsResponse(raw: unknown): EventsReport {
  const { data: d, ...base } = envelope(raw);
  const f = d.funnel && typeof d.funnel === "object" ? d.funnel : null;
  return {
    ...base,
    totals: arr(d.totals, "event totals").map((r): EventTotalRow => ({ type: String(r?.type ?? ""), events: numOrNull(r?.events), sessions: numOrNull(r?.sessions) })),
    orders: d.orders && typeof d.orders === "object" ? {
      created: numOrNull(d.orders.created), confirmed: numOrNull(d.orders.confirmed),
      paid: numOrNull(d.orders.paid), partiallyPaid: numOrNull(d.orders.partiallyPaid), paidRevenue: numOrNull(d.orders.paidRevenue),
    } : null,
    funnel: f ? {
      sessionsWithProductView: numOrNull(f.sessionsWithProductView), sessionsWithAddToCart: numOrNull(f.sessionsWithAddToCart),
      sessionsWithCheckoutStarted: numOrNull(f.sessionsWithCheckoutStarted), sessionsWithOrderCreatedSignal: numOrNull(f.sessionsWithOrderCreatedSignal),
      checkoutToOrderCreatedSignalRate: numOrNull(f.checkoutToOrderCreatedSignalRate),
    } : null,
    topViewedProducts: arr(d.topViewedProducts, "viewed products").map(product),
    topClickedProducts: arr(d.topClickedProducts, "clicked products").map(product),
    searchTerms: arr(d.searchTerms, "search terms").map((t): SearchTermRow => ({ term: String(t?.term ?? ""), searches: numOrNull(t?.searches), sessions: numOrNull(t?.sessions), noResultSearches: numOrNull(t?.noResultSearches), avgResults: numOrNull(t?.avgResults) })),
    banners: arr(d.banners, "banners").map((b): BannerRow => ({ placement: strOrNull(b?.placement), bannerId: strOrNull(b?.bannerId), clicks: numOrNull(b?.clicks), sessions: numOrNull(b?.sessions) })),
  };
}

// ------------------------------------------------------------------ safe display text

const MAX_PATH = 70;
const MAX_TERM = 60;
// A path segment that looks like a token / long id / e-mail is hidden: confirmation links, password resets and similar must never be echoed.
const looksSensitive = (seg: string) => seg.includes("@") || /^[0-9a-f]{16,}$/i.test(seg) || (/^[A-Za-z0-9_-]{24,}$/.test(seg) && /\d/.test(seg) && /[A-Za-z]/.test(seg));

/** A readable page path for the admin: no query string, no #fragment, no token-like segments, no host; long paths are shortened (full safe path in `title`). */
export function displayPath(raw: string | null | undefined): { text: string; full: string } {
  let p = (raw ?? "").trim();
  p = p.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, ""); // a full URL is reduced to its path
  p = p.split("#")[0].split("?")[0];
  if (!p) return { text: "(unknown)", full: "(unknown)" };
  if (!p.startsWith("/")) p = `/${p}`;
  const full = p.split("/").map((s) => (s && looksSensitive(s) ? ":id" : s)).join("/");
  return { text: full.length > MAX_PATH ? `${full.slice(0, MAX_PATH - 1)}…` : full, full };
}

/** Visitor-typed text (search terms) is aggregated by the API; here it is also shortened, and anything that looks like contact data is hidden. */
export function safeText(raw: string | null | undefined, max = MAX_TERM): string {
  const s = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!s) return "(empty)";
  if (s.includes("@") || /\d[\d\s().-]{7,}\d/.test(s)) return "[hidden: looks like contact details]";
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** seconds -> "1h 05m", "3m 08s", "42s"; null -> "—" (never measured, NOT 0s) */
export function formatSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return UNAVAILABLE;
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(r).padStart(2, "0")}s`;
}

export const formatDecimal1 = (n: number | null | undefined): string => (n === null || n === undefined || !Number.isFinite(n) ? UNAVAILABLE : n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

// ------------------------------------------------------------------ page-list view models

export interface PagerView { page: number; totalPages: number; total: number; rangeText: string; hasPrev: boolean; hasNext: boolean }
export interface PageRowView { path: string; fullPath: string; pageViewsText: string | null; sessionsText: string; timeText: string; timeHint: string }
export interface PageListView {
  kind: PageKind;
  state: SectionState;
  message: SectionMessage | null;
  rows: PageRowView[];
  pager: PagerView;
}

/** `status` decides the state, not the row count: a page beyond the end of a tracked list is an empty PAGE, not "no data". */
export function pageListState(status: DataStatus): SectionState {
  return status === "tracking_not_started" ? "unavailable" : status === "no_data_in_range" ? "empty" : "ready";
}

function pagerOf(m: PageMeta, count: number): PagerView {
  const first = count ? (m.page - 1) * m.pageSize + 1 : 0;
  return {
    page: m.page, totalPages: m.totalPages, total: m.total,
    rangeText: first ? `${formatCount(first)}–${formatCount(first + count - 1)} of ${formatCount(m.total)}` : `0 of ${formatCount(m.total)}`,
    hasPrev: m.page > 1, hasNext: m.page < m.totalPages,
  };
}

export function buildPopularPagesView(report: PopularPagesReport): PageListView {
  const state = pageListState(report.status);
  return {
    kind: "popular", state, message: statusMessage(report, "Page analytics"),
    rows: state === "ready" ? report.items.map((r): PageRowView => {
      const p = displayPath(r.path);
      return {
        path: p.text, fullPath: p.full, pageViewsText: formatCount(r.pageViews), sessionsText: formatCount(r.sessions), timeText: formatSeconds(r.avgActiveSeconds),
        timeHint: r.avgActiveSeconds === null ? "Not measured: no view of this page reported its active time" : `Average over ${formatCount(r.measuredViews)} measured ${r.measuredViews === 1 ? "view" : "views"}`,
      };
    }) : [],
    pager: pagerOf(report.paging, state === "ready" ? report.items.length : 0),
  };
}

export function buildEntryPagesView(report: EntryPagesReport, kind: "landing" | "exit"): PageListView {
  const state = pageListState(report.status);
  return {
    kind, state, message: statusMessage(report, kind === "landing" ? "Landing pages" : "Exit pages"),
    rows: state === "ready" ? report.items.map((r): PageRowView => {
      const p = displayPath(r.path);
      return {
        path: p.text, fullPath: p.full, pageViewsText: null, sessionsText: formatCount(r.sessions), timeText: formatSeconds(r.avgSessionDurationSeconds),
        timeHint: r.avgSessionDurationSeconds === null ? "Not measured for these sessions" : "Average total duration of these sessions",
      };
    }) : [],
    pager: pagerOf(report.paging, state === "ready" ? report.items.length : 0),
  };
}

// ------------------------------------------------------------------ event view models

export const EVENT_LABELS: Record<string, string> = {
  product_view: "Product views", product_click: "Product clicks", search: "Searches", category_navigation: "Category navigation", add_to_cart: "Add to cart",
  remove_from_cart: "Remove from cart", checkout_started: "Checkout started", order_created: "Order-created browser signal", order_completed: "Legacy order-completed signal", banner_click: "Banner clicks",
  product_compare: "Product comparisons", scroll_depth: "Scroll-depth milestones", outbound_click: "Outbound link clicks", cta_click: "Call-to-action clicks",
};
export const eventLabel = (type: string) => EVENT_LABELS[type] ?? categoryLabel(type);

/** bar length relative to the largest value in the SAME list (a display scale, not a rate). 0 when nothing to scale. */
export function relativeBar(value: number | null, max: number): number {
  if (value === null || !Number.isFinite(value) || !Number.isFinite(max) || max <= 0 || value < 0) return 0;
  return Math.min(100, Math.round((value / max) * 1000) / 10);
}
const maxOf = (vs: (number | null)[]) => vs.reduce<number>((m, v) => (v !== null && v > m ? v : m), 0);

export interface EventRowView { type: string; label: string; eventsText: string; sessionsText: string; barPct: number; note: string | null }
export interface FunnelStepView { key: string; label: string; sessionsText: string; barPct: number }
export interface FunnelView { steps: FunnelStepView[]; rateLabel: string; rateText: string; rateHint: string }
export interface ProductRowView { name: string; idText: string; eventsText: string; sessionsText: string }
export interface SearchRowView { term: string; searchesText: string; sessionsText: string; noResultsText: string; avgResultsText: string }
export interface BannerRowView { placement: string; bannerId: string; clicksText: string; sessionsText: string }

export interface EventsView {
  state: SectionState;
  message: SectionMessage | null;
  tiles: SummaryCard[];
  breakdown: EventRowView[];
  funnel: FunnelView | null;
  viewedProducts: ProductRowView[];
  clickedProducts: ProductRowView[];
  searchTerms: SearchRowView[];
  banners: BannerRowView[];
}

const productRow = (p: ProductRow): ProductRowView => ({
  name: p.name ? safeText(p.name, 60) : "Product (name unavailable)",
  idText: p.productId ? (p.productId.length > 14 ? `${p.productId.slice(0, 13)}…` : p.productId) : UNAVAILABLE,
  eventsText: formatCount(p.events), sessionsText: formatCount(p.sessions),
});

export function buildEventsView(report: EventsReport): EventsView {
  const state = pageListState(report.status);
  const empty: EventsView = { state, message: statusMessage(report, "Event analytics"), tiles: [], breakdown: [], funnel: null, viewedProducts: [], clickedProducts: [], searchTerms: [], banners: [] };
  if (state !== "ready") return empty;

  const by = new Map(report.totals.map((t) => [t.type, t]));
  const known: string[] = [...EVENT_TYPES];
  const order = [...known, ...report.totals.map((t) => t.type).filter((t) => !known.includes(t))];
  const max = maxOf(report.totals.map((t) => t.events));
  // API row missing for a type (should not happen for a ready report): shown as unavailable "—", never invented as 0.
  const breakdown = order.map((type): EventRowView => {
    const t = by.get(type);
    return {
      type, label: eventLabel(type), eventsText: formatCount(t ? t.events : null), sessionsText: formatCount(t ? t.sessions : null), barPct: relativeBar(t ? t.events : null, max),
      note: type === "order_created" || type === "order_completed" ? "Browser-reported signal only; not authoritative order or payment evidence" : null,
    };
  });

  const tile = (type: string, hint: string): SummaryCard => {
    const t = by.get(type);
    const value = t ? t.events : null;
    return { key: type, title: eventLabel(type), value: formatCount(value), hint: t && t.sessions !== null ? `${hint}${hint ? " · " : ""}${formatCount(t.sessions)} ${t.sessions === 1 ? "session" : "sessions"}` : hint || "Not reported" };
  };
  const f = report.funnel;
  let funnel: FunnelView | null = null;
  if (f) {
    const vals = [f.sessionsWithProductView, f.sessionsWithAddToCart, f.sessionsWithCheckoutStarted, f.sessionsWithOrderCreatedSignal];
    const fmax = maxOf(vals);
    const labels: [string, string][] = [["view", "Viewed a product"], ["cart", "Added to cart"], ["checkout", "Started checkout"], ["order", "Order-created browser signal"]];
    funnel = {
      steps: labels.map(([key, label], i) => ({ key, label, sessionsText: formatCount(vals[i]), barPct: relativeBar(vals[i], fmax) })),
      rateLabel: "Checkout → order-created signal",
      rateText: f.checkoutToOrderCreatedSignalRate === null ? UNAVAILABLE : formatPercent(f.checkoutToOrderCreatedSignalRate * 100),
      rateHint: f.checkoutToOrderCreatedSignalRate === null ? "Not available: no session started checkout in this period" : "Browser-reported order-created sessions ÷ checkout sessions; not a paid conversion rate",
    };
  }
  const orderTiles: SummaryCard[] = report.orders ? [
    { key: "orders-created", title: "Orders created", value: formatCount(report.orders.created), hint: "Persisted order records created in range; not visitor-attributed" },
    { key: "orders-confirmed", title: "Orders confirmed", value: formatCount(report.orders.confirmed), hint: "Current confirmed-or-later order states in this creation cohort" },
    { key: "orders-paid", title: "Fully paid orders", value: formatCount(report.orders.paid), hint: "Persisted PAID status and positive net payment ledger" },
    { key: "orders-partially-paid", title: "Partially paid orders", value: formatCount(report.orders.partiallyPaid), hint: "Persisted PARTIALLY_PAID status and positive net payment ledger" },
    { key: "paid-revenue", title: "Net paid revenue", value: report.orders.paidRevenue === null ? UNAVAILABLE : report.orders.paidRevenue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), hint: "Payment ledger receipts less refunds; order currency; storewide, not visitor-attributed" },
  ] : [];
  return {
    ...empty,
    tiles: [
      ...orderTiles,
      tile("add_to_cart", "Add-to-cart events"), tile("checkout_started", "Checkout events"), tile("order_created", "Unverified browser signal"),
      tile("product_view", ""), tile("product_click", ""), tile("search", ""), tile("banner_click", ""),
    ],
    breakdown, funnel,
    viewedProducts: report.topViewedProducts.map(productRow),
    clickedProducts: report.topClickedProducts.map(productRow),
    searchTerms: report.searchTerms.map((t): SearchRowView => ({
      term: safeText(t.term), searchesText: formatCount(t.searches), sessionsText: formatCount(t.sessions), noResultsText: formatCount(t.noResultSearches),
      avgResultsText: t.avgResults === null ? UNAVAILABLE : formatDecimal1(t.avgResults),
    })),
    banners: report.banners.map((b): BannerRowView => ({ placement: b.placement ?? "(not set)", bannerId: b.bannerId ? safeText(b.bannerId, 24) : UNAVAILABLE, clicksText: formatCount(b.clicks), sessionsText: formatCount(b.sessions) })),
  };
}

// =====================================================================================================================
// PHASE 05E - CSV export of the dashboard's AGGREGATE reports. Same Phase 05A endpoints and contracts as the dashboard, no new data.
// Rules: only the numbers the API already aggregates (no visitor / session / user id, IP, user agent, raw URL or search text is ever
// requested or written); the selected date range only; nothing is silently cut: a list that cannot be fetched completely is exported
// as PARTIAL, named PARTIAL in the file name and reported as partial in the UI. Unknown / never-measured values are empty cells (not 0).
// =====================================================================================================================

/** Largest page the API serves, and its offset cap (docs/05A: pageSize <= 100, offset <= 10000) -> pages 1..101 -> at most 10,100 rows per list. */
export const EXPORT_PAGE_SIZE = 100;
export const EXPORT_MAX_OFFSET = 10_000;
export const EXPORT_MAX_PAGE = Math.floor(EXPORT_MAX_OFFSET / EXPORT_PAGE_SIZE) + 1;
/** API maximum for the short "top N" lists (campaigns, countries): reaching it means the list may be cut by the API. */
export const EXPORT_TOP_LIMIT = 50;
export const CSV_BOM = "\uFEFF";

export type ExportKey = "overview" | "traffic" | "audience" | "pages-popular" | "pages-landing" | "pages-exit" | "events";
export const EXPORT_DATASETS: { key: ExportKey; label: string; filePart: string; description: string }[] = [
  { key: "overview", label: "Overview: daily statistics", filePart: "overview-daily", description: "Visitors, sessions and page views for every day" },
  { key: "traffic", label: "Traffic sources", filePart: "traffic-sources", description: "Channels, referring websites and campaigns" },
  { key: "audience", label: "Audience breakdown", filePart: "audience", description: "Device, browser, operating system and country" },
  { key: "pages-popular", label: "Popular pages", filePart: "popular-pages", description: "Most viewed pages" },
  { key: "pages-landing", label: "Landing pages", filePart: "landing-pages", description: "Where sessions start" },
  { key: "pages-exit", label: "Exit pages", filePart: "exit-pages", description: "Where sessions end" },
  { key: "events", label: "Event breakdown", filePart: "events", description: "Counts of each tracked shopper action" },
];

// ------------------------------------------------------------------ CSV serialisation

export type CsvValue = string | number | null | undefined;
export interface CsvTable { headers: string[]; rows: CsvValue[][] }

/**
 * One RFC 4180 cell. null / undefined / non-finite numbers -> empty (unknown, never "0"). Text that starts with = + - @ TAB or CR is
 * prefixed with an apostrophe so a spreadsheet cannot run it as a formula (referrer domains, campaign names and paths are visitor-influenced).
 * Real numbers are written as-is.
 */
export function csvCell(v: CsvValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The CSV text: header row + one line per row, CRLF line endings, UTF-8 BOM first so Excel reads non-ASCII text correctly. */
export function toCsv(table: CsvTable, bom = true): string {
  const lines = [table.headers, ...table.rows].map((r) => r.map(csvCell).join(","));
  return `${bom ? CSV_BOM : ""}${lines.join("\r\n")}\r\n`;
}

export function exportFileName(key: ExportKey, range: { fromDate: string; toDate: string }, complete: boolean): string {
  const part = EXPORT_DATASETS.find((d) => d.key === key)?.filePart ?? key;
  return `visitor-analytics_${part}_${range.fromDate}_to_${range.toDate}${complete ? "" : "_PARTIAL"}.csv`;
}

// ------------------------------------------------------------------ request params

export function exportPageParams(dateParams: Record<string, string>, page: number): Record<string, string> {
  return { ...dateParams, page: String(page), pageSize: String(EXPORT_PAGE_SIZE), limit: String(EXPORT_TOP_LIMIT) };
}
export const exportTopParams = (dateParams: Record<string, string>): Record<string, string> => ({ ...dateParams, limit: String(EXPORT_TOP_LIMIT) });

// ------------------------------------------------------------------ tables (aggregates only)

const round2 = (n: number | null): number | null => (n === null ? null : Math.round(n * 100) / 100);
const secs = (n: number | null): number | null => (n === null ? null : Math.round(n * 10) / 10);

export function overviewTable(r: OverviewReport): CsvTable {
  return {
    headers: ["Date (Asia/Dhaka)", "Visitors", "Sessions", "Page views", "Tracking data"],
    rows: r.daily.map((d) => [d.date, d.visitors, d.sessions, d.pageViews, d.visitors === null && d.sessions === null && d.pageViews === null ? "Not tracked yet" : "Tracked"]),
  };
}

export function trafficTable(first: TrafficReport, domains: ReferrerRow[]): CsvTable {
  const total = first.totalSessions;
  const pct = (share: number | null, sessions: number | null) => round2(sharePercent(share, sessions, total));
  const rows: CsvValue[][] = [
    ...first.channels.map((c): CsvValue[] => ["Channel", categoryLabel(c.key), "", "", c.sessions, c.visitors, pct(c.share, c.sessions)]),
    ...domains.map((d): CsvValue[] => ["Referring website", d.domain || "(unknown)", "", "", d.sessions, d.visitors, pct(d.share, d.sessions)]),
    ...first.campaigns.map((c): CsvValue[] => ["Campaign", campaignLabel(c), c.source ?? "(not set)", c.medium ?? "(not set)", c.sessions, c.visitors, round2(safePercent(c.sessions, total))]),
  ];
  return { headers: ["Section", "Name", "Source", "Medium", "Sessions", "Visitors", "Share of all sessions (%)"], rows };
}

export function audienceTable(r: AudienceReport): CsvTable {
  const total = r.totalSessions;
  const cat = (dim: string, rows: CategoryRow[]): CsvValue[][] => rows.map((c) => [dim, categoryLabel(c.key), c.sessions, c.visitors, round2(sharePercent(c.share, c.sessions, total))]);
  const rows: CsvValue[][] = [...cat("Device", r.devices), ...cat("Browser", r.browsers), ...cat("Operating system", r.operatingSystems)];
  if (r.countries.available) {
    for (const c of r.countries.items) rows.push(["Country", countryLabel(c.country), c.sessions, c.visitors, round2(sharePercent(c.share, c.sessions, total))]);
    const u = r.countries.unknownSessions;
    if (u !== null && u > 0) rows.push(["Country", "Unknown", u, null, round2(safePercent(u, total))]);
  }
  return { headers: ["Dimension", "Category", "Sessions", "Visitors", "Share of all sessions (%)"], rows };
}

/** page paths are written in their SAFE form (no query string, fragment, host or token-like segment), never shortened */
export function popularPagesTable(r: PopularPagesReport): CsvTable {
  return {
    headers: ["Page", "Page views", "Sessions", "Avg. active time (seconds)", "Views with measured time"],
    rows: r.items.map((p) => [displayPath(p.path).full, p.pageViews, p.sessions, secs(p.avgActiveSeconds), p.measuredViews]),
  };
}
export function entryPagesTable(r: EntryPagesReport): CsvTable {
  return { headers: ["Page", "Sessions", "Avg. session duration (seconds)"], rows: r.items.map((p) => [displayPath(p.path).full, p.sessions, secs(p.avgSessionDurationSeconds)]) };
}

export function eventsTable(r: EventsReport): CsvTable {
  return {
    headers: ["Event", "Event count", "Sessions with this event", "Note"],
    rows: r.totals.map((t) => [eventLabel(t.type), t.events, t.sessions, t.type === "order_created" || t.type === "order_completed" ? "Browser-reported only; not revenue evidence" : ""]),
  };
}

// ------------------------------------------------------------------ complete paging

export class ExportRangeChangedError extends Error {
  constructor() { super("The reporting day changed while the export was running. Run the export again."); this.name = "ExportRangeChangedError"; }
}

interface Paged<R, I> { report: R; items: I[]; paging: PageMeta }

/**
 * Reads EVERY page the API allows (page 1..min(totalPages, EXPORT_MAX_PAGE)) and says honestly whether that was everything.
 * complete=false when the list is longer than the API's paging cap, or when the row count did not match the API's total (data moved).
 * All pages must report the same date range, otherwise ExportRangeChangedError (a mixed-range file would be wrong).
 */
export async function collectAllPages<R extends { range: { fromDate: string; toDate: string } }, I>(
  fetchPage: (page: number) => Promise<Paged<R, I>>,
  opts: { maxPage?: number; signal?: AbortSignal } = {},
): Promise<{ first: R; items: I[]; total: number; complete: boolean; reason: string | null }> {
  const maxPage = opts.maxPage ?? EXPORT_MAX_PAGE;
  const first = await fetchPage(1);
  const items = [...first.items];
  const lastPage = Math.min(first.paging.totalPages, maxPage);
  for (let p = 2; p <= lastPage; p++) {
    if (opts.signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
    const next = await fetchPage(p);
    if (next.report.range.fromDate !== first.report.range.fromDate || next.report.range.toDate !== first.report.range.toDate) throw new ExportRangeChangedError();
    items.push(...next.items);
  }
  const total = first.paging.total;
  if (first.paging.totalPages > maxPage) {
    return { first: first.report, items, total, complete: false, reason: `This list has ${formatCount(total)} rows but the report allows reading only the first ${formatCount(items.length)}. Choose a shorter date range to export the rest.` };
  }
  if (items.length !== total) {
    return { first: first.report, items, total, complete: false, reason: `The list changed while exporting (${formatCount(items.length)} rows read, ${formatCount(total)} expected). Run the export again.` };
  }
  return { first: first.report, items, total, complete: true, reason: null };
}

/** a short ranked list that reached the API's maximum may have been cut by the API: say so */
export const topListCut = (name: string, count: number): string | null =>
  count >= EXPORT_TOP_LIMIT ? `${name}: the report returns at most ${EXPORT_TOP_LIMIT} entries and this list reached that limit, so some may be missing.` : null;

// ------------------------------------------------------------------ orchestration (the API is injected: tested with fakes)

export interface ExportApi {
  overview(params: Record<string, string>, signal?: AbortSignal): Promise<OverviewReport>;
  trafficSources(params: Record<string, string>, signal?: AbortSignal): Promise<TrafficReport>;
  audience(params: Record<string, string>, signal?: AbortSignal): Promise<AudienceReport>;
  popularPages(params: Record<string, string>, signal?: AbortSignal): Promise<PopularPagesReport>;
  entryPages(kind: "landing" | "exit", params: Record<string, string>, signal?: AbortSignal): Promise<EntryPagesReport>;
  events(params: Record<string, string>, signal?: AbortSignal): Promise<EventsReport>;
}

export type ExportOutcome =
  | { kind: "file"; filename: string; csv: string; rows: number; complete: boolean; limitations: string[]; range: { fromDate: string; toDate: string } }
  | { kind: "empty"; message: string; range: { fromDate: string; toDate: string } };

const EMPTY_UNAVAILABLE = "Visitor tracking had not started in this period, so there is nothing to export (the figures are unavailable, not zero).";
const EMPTY_NO_VISITS = "No visits were recorded in this period, so there is nothing to export.";

function finish(key: ExportKey, table: CsvTable, range: { fromDate: string; toDate: string }, status: DataStatus, limitations: string[], complete: boolean): ExportOutcome {
  // the daily series is the one dataset where real zeros are worth exporting; every other list is empty when nobody visited
  if (status === "tracking_not_started") return { kind: "empty", message: EMPTY_UNAVAILABLE, range };
  if (status === "no_data_in_range" && key !== "overview") return { kind: "empty", message: EMPTY_NO_VISITS, range };
  if (table.rows.length === 0) return { kind: "empty", message: "There are no rows to export for this period.", range };
  return { kind: "file", filename: exportFileName(key, range, complete), csv: toCsv(table), rows: table.rows.length, complete, limitations, range: { fromDate: range.fromDate, toDate: range.toDate } };
}

/** Fetches what the dashboard shows (same endpoints, the selected range) and returns the CSV, an "empty" notice, or throws (the UI shows the error). */
export async function buildExport(key: ExportKey, dateParams: Record<string, string>, api: ExportApi, signal?: AbortSignal): Promise<ExportOutcome> {
  switch (key) {
    case "overview": {
      const r = await api.overview({ ...dateParams }, signal);
      return finish(key, overviewTable(r), r.range, r.status, [], true);
    }
    case "traffic": {
      const all = await collectAllPages((p) => api.trafficSources(exportPageParams(dateParams, p), signal).then((report) => ({ report, items: report.referrerDomains.items, paging: report.referrerDomains })), { signal });
      const r = all.first;
      const cut = topListCut("Campaigns", r.campaigns.length);
      const limitations = [all.reason, cut].filter((x): x is string => !!x);
      return finish(key, trafficTable(r, all.items), r.range, r.status, limitations, limitations.length === 0);
    }
    case "audience": {
      const r = await api.audience(exportTopParams(dateParams), signal);
      const cut = r.countries.available ? topListCut("Countries", r.countries.items.length) : null;
      return finish(key, audienceTable(r), r.range, r.status, cut ? [cut] : [], !cut);
    }
    case "pages-popular": {
      const all = await collectAllPages((p) => api.popularPages(exportPageParams(dateParams, p), signal).then((report) => ({ report, items: report.items, paging: report.paging })), { signal });
      return finish(key, popularPagesTable({ ...all.first, items: all.items }), all.first.range, all.first.status, all.reason ? [all.reason] : [], all.complete);
    }
    case "pages-landing":
    case "pages-exit": {
      const kind = key === "pages-landing" ? "landing" : "exit";
      const all = await collectAllPages((p) => api.entryPages(kind, exportPageParams(dateParams, p), signal).then((report) => ({ report, items: report.items, paging: report.paging })), { signal });
      return finish(key, entryPagesTable({ ...all.first, items: all.items }), all.first.range, all.first.status, all.reason ? [all.reason] : [], all.complete);
    }
    case "events": {
      const r = await api.events(exportTopParams(dateParams), signal);
      return finish(key, eventsTable(r), r.range, r.status, [], true);
    }
  }
}

/** A plain-language message for a failed export (never the raw error object). */
export function exportErrorMessage(err: unknown): { message: string; retryable: boolean } {
  const e = err as { name?: string; message?: string; response?: { status?: number; data?: { message?: unknown } } } | null;
  if (e?.name === "ExportRangeChangedError") return { message: e.message ?? "Run the export again.", retryable: true };
  const status = e?.response?.status;
  if (status === 401) return { message: "Your session has expired. Sign in again, then export.", retryable: false };
  if (status === 403) return { message: "You don't have permission to export visitor analytics.", retryable: false };
  const server = typeof e?.response?.data?.message === "string" ? e.response.data.message : null;
  if (status === 400) return { message: server ?? "The selected date range is not valid. Choose another range and try again.", retryable: false };
  if (status === 503) return { message: server ?? "The report took too long. Choose a shorter date range and try again.", retryable: true };
  if (!e?.response) return { message: "The export could not reach the server. Check your connection and try again.", retryable: true };
  return { message: server ?? "The export could not be created. Try again.", retryable: true };
}

/** the notice shown after a finished export: "complete" only when it really is */
export function exportSummary(o: Extract<ExportOutcome, { kind: "file" }>): { type: "success" | "warning"; title: string; lines: string[] } {
  const rows = `${formatCount(o.rows)} ${o.rows === 1 ? "row" : "rows"}`;
  return o.complete
    ? { type: "success", title: `Exported ${rows}: ${o.filename}`, lines: [`Covers ${o.range.fromDate} to ${o.range.toDate} (Asia/Dhaka). Totals only; no visitor details are included.`] }
    : { type: "warning", title: `Partial export (${rows}): ${o.filename}`, lines: ["This file does NOT contain everything for the period.", ...o.limitations] };
}
