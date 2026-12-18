// PHASE 04 - the ONLY place storefront code reports interaction events to the visitor tracker. Each helper takes just the few
// fields the backend allow-list accepts (ids, counts, a search term, a price total) - never form values, names, e-mail,
// phone, addresses or payment data - and never throws. Nothing is sent without consent (the tracker is inactive then).
import { trackEvent } from "@/lib/visitorTracker";

type Id = string | null | undefined;

export function trackSearchEvent(term: string, resultCount?: number): boolean {
  const t = (term ?? "").trim();
  // Query contents can include personal data; keep only length/result count and dedupe within a minute.
  return t.length >= 2 ? trackEvent("search", { termLength: Math.min(100, t.length), resultCount }, { dedupeKey: `length:${Math.min(100, t.length)}`, windowMs: 1_000 }) : false;
}

export function trackProductComparisonEvent(productId: Id, comparedProductId: Id): boolean {
  if (!productId || !comparedProductId || productId === comparedProductId) return false;
  return trackEvent("product_compare", { productId, comparedProductId }, { dedupeKey: `${productId}|${comparedProductId}`, windowMs: 2_000 });
}

export function trackAddToCartEvent(productId: Id, variationId?: Id, quantity?: number): boolean {
  if (!productId) return false;
  // Two call sites can report one add (product page helper + the product-analytics bridge): one event per 2 s per line.
  return trackEvent("add_to_cart", { productId, variationId, quantity }, { dedupeKey: `${productId}|${variationId ?? ""}`, windowMs: 2_000 });
}

export function trackRemoveFromCartEvent(productId: Id, variationId?: Id, quantity?: number): boolean {
  if (!productId) return false;
  return trackEvent("remove_from_cart", { productId, variationId, quantity }, { dedupeKey: `${productId}|${variationId ?? ""}`, windowMs: 1_000 });
}

export function trackCheckoutStartedEvent(itemCount: number, value?: number): boolean {
  return trackEvent("checkout_started", { itemCount, value }, { dedupeKey: "checkout", windowMs: 30 * 60_000 });
}

/** This is only a browser-side order-created signal; persisted orders/payments are the source of conversion and revenue metrics. */
export function trackOrderCreatedEvent(orderId: Id, itemCount?: number): boolean {
  if (!orderId) return false;
  const clean = String(orderId).replace(/[^A-Za-z0-9_-]/g, "");
  if (!clean) return false;
  return trackEvent("order_created", { orderId: clean, itemCount }, { id: `order-${clean}`.slice(0, 64).padEnd(8, "0"), dedupeKey: clean, windowMs: 60 * 60_000 });
}

export function trackBannerClickEvent(bannerId: Id, placement: string): boolean {
  const id = bannerId && /^[A-Za-z0-9_.:-]{1,64}$/.test(bannerId) ? bannerId : undefined;
  return trackEvent("banner_click", { bannerId: id, placement }, { dedupeKey: `${placement}|${id ?? ""}`, windowMs: 2_000 });
}
