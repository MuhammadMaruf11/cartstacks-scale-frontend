// MINI PHASE 14B - pure helpers for the admin Product List analytics column (no React / DOM, unit-tested in tests/mp14b).
// Numbers always come from the backend batch summary (GET /analytics/products/summary); nothing is counted in the browser.

export const PRODUCT_ANALYTICS_PERMISSION = "product_analytics.view";
/** Backend limit per summary request (MAX_SUMMARY_PRODUCTS). Larger pages are split into several batched requests. */
export const SUMMARY_BATCH_SIZE = 100;
export const ANALYTICS_RANGE_LABEL = "Last 30 days";

export interface ProductMetrics {
  views: number;
  clicks: number;
  addToCart: number;
  incompleteOrders: number;
  orders: number;
}

export const ZERO_METRICS: ProductMetrics = { views: 0, clicks: 0, addToCart: 0, incompleteOrders: 0, orders: 0 };

export type MetricKey = "viewsClicks" | "addToCart" | "incompleteOrders" | "ordered";

export const METRIC_LABELS: Record<MetricKey, { label: string; short: string; tip: string }> = {
  viewsClicks: {
    label: "Views / Clicks",
    short: "Views / Clicks",
    tip: `Product page views / clicks on the product from storefront listings, ${ANALYTICS_RANGE_LABEL.toLowerCase()}. Reported separately, never added together.`,
  },
  addToCart: {
    label: "Add to Cart",
    short: "Add to Cart",
    tip: `Successful add-to-cart actions on the storefront, ${ANALYTICS_RANGE_LABEL.toLowerCase()}.`,
  },
  incompleteOrders: {
    label: "Incomplete Orders",
    short: "Incomplete",
    tip: `Checkout attempts containing this product that never became an order, ${ANALYTICS_RANGE_LABEL.toLowerCase()}.`,
  },
  ordered: {
    label: "Ordered",
    short: "Ordered",
    tip: `Orders containing this product (cancelled, returned, failed-delivery and refunded orders are not counted), ${ANALYTICS_RANGE_LABEL.toLowerCase()}.`,
  },
};

const count = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
};

/** Accepts the raw summary body ({items:[...]} with or without the {success,data} envelope) and returns productId -> metrics. */
export function parseSummary(raw: unknown): Record<string, ProductMetrics> {
  const r = raw as any;
  const items = r?.items ?? r?.data?.items ?? r?.data?.data?.items;
  const out: Record<string, ProductMetrics> = {};
  if (!Array.isArray(items)) return out;
  for (const it of items) {
    if (!it || typeof it.productId !== "string") continue;
    out[it.productId] = {
      views: count(it.views),
      clicks: count(it.clicks),
      addToCart: count(it.addToCart),
      incompleteOrders: count(it.incompleteOrders),
      orders: count(it.orders),
    };
  }
  return out;
}

/** Unique, valid ids of the rows currently on screen, in a stable (sorted) order so the same page always shares one cache entry. */
export function pageProductIds(rows: ReadonlyArray<{ id?: unknown }> | null | undefined): string[] {
  const ids = new Set<string>();
  for (const r of rows ?? []) {
    if (typeof r?.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(r.id)) ids.add(r.id);
  }
  return [...ids].sort();
}

export function chunkIds(ids: readonly string[], size = SUMMARY_BATCH_SIZE): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

export const fmtCount = (n: number) => n.toLocaleString("en-US");

/** The four display values of one row. `null` metrics (no data yet) render as zeros, never as a stale number. */
export function metricCells(m: ProductMetrics | null | undefined): Record<MetricKey, string> {
  const x = m ?? ZERO_METRICS;
  return {
    viewsClicks: `${fmtCount(x.views)} / ${fmtCount(x.clicks)}`,
    addToCart: fmtCount(x.addToCart),
    incompleteOrders: fmtCount(x.incompleteOrders),
    ordered: fmtCount(x.orders),
  };
}

/** Whether the analytics column may be shown/fetched at all: permission resolved AND granted. */
export function analyticsAllowed(hasPermission: (k: string) => boolean): boolean {
  return hasPermission(PRODUCT_ANALYTICS_PERMISSION) === true;
}
