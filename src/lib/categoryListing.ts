// Category listing query + indexability rule (P9). Pure, dependency-free.
//
// WHY A SHARED MODULE: the category page and its generateMetadata() must issue the
// IDENTICAL product-list request. With identical URL + options, Next serves the
// second lookup from the first one's request memoization / data cache instead of
// hitting the backend twice. If the two ever drift (different default sort, limit,
// param order), metadata silently becomes an extra backend call per render.
export const CATEGORY_PAGE_SIZE = 12;
export const CATEGORY_VALID_SORTS = ["newest", "price_asc", "price_desc", "best_selling"];

export interface CategoryListInput {
  page?: string;
  sortBy?: string;
  limit?: string;
}

/** Exactly the params the category page has always sent (same keys, same order, same defaults). */
export function categoryListQuery(categoryId: string, q: CategoryListInput) {
  return {
    categoryId,
    page: Math.max(1, Number(q.page) || 1),
    limit: Number(q.limit) || CATEGORY_PAGE_SIZE,
    sortBy: CATEGORY_VALID_SORTS.includes(q.sortBy ?? "") ? (q.sortBy as string) : "newest",
  };
}

/**
 * Should this listing URL stay out of the index?
 *  - an EMPTY category (page 1 shows nothing and the API reports no products), or
 *  - an OUT-OF-RANGE page (?page=N shows no products).
 * Both render a "no products" shell, i.e. a soft-404 candidate with no value.
 *
 * Deliberately keyed on what shoppers see (`itemCount`), so a malformed response
 * whose `meta` defaults to zeros while products ARE present can never noindex a
 * populated category. Callers must NOT call this when the list request failed —
 * "unknown" stays indexable (an outage must not de-index a category).
 */
export function listingIsThin(args: { page: number; itemCount: number; total: number }): boolean {
  if (args.itemCount > 0) return false;
  return args.page > 1 || args.total === 0;
}
