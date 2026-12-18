// Mini Phase 08 - All Products filter state. PURE (no React / Next imports) so it runs under node in tests/mp08.
// Every key below is a query parameter the public products API ALREADY accepts (QueryProductsDto on GET /v1/products/public:
// categoryId [includes sub-categories], brandId, minPrice, maxPrice, stockStatus). Nothing here needs a backend change, and
// nothing is offered that the product data cannot answer (there is no attribute filter on that endpoint, so none is shown).

export const STOCK_OPTIONS = ["in_stock", "out_of_stock"] as const;
export type StockStatus = (typeof STOCK_OPTIONS)[number];

export interface ProductFilters {
  categoryId?: string;
  brandId?: string;
  minPrice?: string; // whole number, kept as string like the URL / API
  maxPrice?: string;
  stockStatus?: StockStatus;
}

export const FILTER_KEYS = ["categoryId", "brandId", "minPrice", "maxPrice", "stockStatus"] as const;

// Backend validates ids with @IsUUID(); an invalid id would 400 the whole list, so such URLs are ignored instead.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WHOLE = /^\d{1,9}$/; // prices are whole numbers (Mini Phase 07)

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

/** Read + sanitise filters from URL query params. Unknown / malformed values are dropped, never forwarded to the API. */
export function parseFilters(raw: RawParams | URLSearchParams): ProductFilters {
  const get = (k: string) => (raw instanceof URLSearchParams ? raw.get(k)?.trim() || undefined : first(raw[k]));
  const out: ProductFilters = {};
  const cat = get("categoryId");
  if (cat && UUID.test(cat)) out.categoryId = cat;
  const brand = get("brandId");
  if (brand && UUID.test(brand)) out.brandId = brand;
  const min = get("minPrice");
  if (min && WHOLE.test(min)) out.minPrice = String(Number(min));
  const max = get("maxPrice");
  if (max && WHOLE.test(max)) out.maxPrice = String(Number(max));
  if (out.minPrice && out.maxPrice && Number(out.minPrice) > Number(out.maxPrice)) {
    delete out.minPrice;
    delete out.maxPrice;
  }
  const stock = get("stockStatus");
  if (stock && (STOCK_OPTIONS as readonly string[]).includes(stock)) out.stockStatus = stock as StockStatus;
  return out;
}

/** Params for getProductsWithMeta - only the active filters. */
export function toApiParams(f: ProductFilters): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of FILTER_KEYS) if (f[k]) out[k] = f[k] as string;
  return out;
}

/** Badge number: category, brand, stock each count 1; the price range counts 1 (min and/or max). */
export function countActiveFilters(f: ProductFilters): number {
  return (f.categoryId ? 1 : 0) + (f.brandId ? 1 : 0) + (f.minPrice || f.maxPrice ? 1 : 0) + (f.stockStatus ? 1 : 0);
}

export const sameFilters = (a: ProductFilters, b: ProductFilters) => FILTER_KEYS.every((k) => (a[k] ?? "") === (b[k] ?? ""));

/** Inline validation for the price inputs. Empty is fine (open-ended range). */
export function validateFilters(f: ProductFilters): { minPrice?: string; maxPrice?: string } {
  const errors: { minPrice?: string; maxPrice?: string } = {};
  if (f.minPrice && !WHOLE.test(f.minPrice)) errors.minPrice = "Enter a whole number (no decimals).";
  if (f.maxPrice && !WHOLE.test(f.maxPrice)) errors.maxPrice = "Enter a whole number (no decimals).";
  if (!errors.minPrice && !errors.maxPrice && f.minPrice && f.maxPrice && Number(f.minPrice) > Number(f.maxPrice)) {
    errors.maxPrice = "Maximum must be at least the minimum.";
  }
  return errors;
}

/** Normalise a draft before applying (blank strings removed, leading zeros stripped). */
export function cleanDraft(f: ProductFilters): ProductFilters {
  const out: ProductFilters = {};
  if (f.categoryId) out.categoryId = f.categoryId;
  if (f.brandId) out.brandId = f.brandId;
  if (f.minPrice?.trim()) out.minPrice = String(Number(f.minPrice.trim()));
  if (f.maxPrice?.trim()) out.maxPrice = String(Number(f.maxPrice.trim()));
  if (f.stockStatus) out.stockStatus = f.stockStatus;
  return out;
}

/**
 * Next URL after applying `filters`: replaces ONLY the filter keys, keeps search / sortBy / limit (and anything else), and
 * drops `page` because the result set changed. Pass {} to clear all filters.
 */
export function buildFilterUrl(basePath: string, current: URLSearchParams | string, filters: ProductFilters): string {
  const next = new URLSearchParams(typeof current === "string" ? current : current.toString());
  for (const k of FILTER_KEYS) next.delete(k);
  next.delete("page");
  const f = cleanDraft(filters);
  for (const k of FILTER_KEYS) if (f[k]) next.set(k, f[k] as string);
  const qs = next.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Remove a single filter (chip "x"). The price range is one chip, so removing it clears both ends. */
export function withoutFilter(f: ProductFilters, key: "categoryId" | "brandId" | "price" | "stockStatus"): ProductFilters {
  const next = { ...f };
  if (key === "price") {
    delete next.minPrice;
    delete next.maxPrice;
  } else delete next[key];
  return next;
}

export interface CategoryOption {
  id: string;
  label: string;
}
interface CategoryNode {
  id: string;
  name: string;
  children?: CategoryNode[];
}
/** Category tree -> flat, indented select options (the API filter already includes sub-categories). */
export function flattenCategories(tree: CategoryNode[] | null | undefined, depth = 0, seen = new Set<string>()): CategoryOption[] {
  const out: CategoryOption[] = [];
  for (const node of tree ?? []) {
    if (!node?.id || seen.has(node.id)) continue;
    seen.add(node.id);
    out.push({ id: node.id, label: `${depth > 0 ? `${"– ".repeat(depth)}` : ""}${node.name}` });
    out.push(...flattenCategories(node.children, depth + 1, seen));
  }
  return out;
}

export function priceLabel(f: ProductFilters): string | null {
  if (f.minPrice && f.maxPrice) return `Price ${f.minPrice} – ${f.maxPrice}`;
  if (f.minPrice) return `Price ≥ ${f.minPrice}`;
  if (f.maxPrice) return `Price ≤ ${f.maxPrice}`;
  return null;
}
