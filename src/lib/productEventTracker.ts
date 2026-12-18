// MINI PHASE 14B - the storefront sender for POST /analytics/product-event. Fire-and-forget: it never throws, never blocks the
// UI and never retries (a retry would be a duplicate). Nothing is sent without analytics consent (same gate as the page-view beacon,
// kept in sync by <ProductEventConsentSync/>), so it fails closed until the setting is known.
import siteConfig from "@/config/site.config";
import endpoints from "@/lib/endpoints";
import { authContextHeaders, getCsrfToken } from "@/lib/authTransport";
import { getAnalyticsSessionId } from "@/lib/analyticsSession";
import { buildProductEvent, createProductEventGuard, type ProductEventInput } from "@/lib/productEvents";
import { trackEvent } from "@/lib/visitorTracker";
import { trackAddToCartEvent } from "@/lib/storefrontEvents";

const guard = createProductEventGuard();
let allowed = false;

export function setProductEventsAllowed(next: boolean) {
  allowed = next;
}
export function productEventsAllowed() {
  return allowed;
}

/** Returns true when a beacon was actually dispatched. */
export function trackProductEvent(input: ProductEventInput, consent: boolean = allowed): boolean {
  try {
    if (typeof window === "undefined" || !consent) return false;
    // Admin builder preview (iframe) is not a storefront visit.
    if (window.location.pathname.startsWith("/homepage-preview")) return false;
    const payload = buildProductEvent(input, getAnalyticsSessionId());
    if (!payload || !guard.shouldSend(payload)) return false;

    // PHASE 04 - the same (already de-duplicated) product event also feeds the visitor-journey stream. It rides the tracker's own
    // batch, so this adds no request. The tracker is inactive without consent, exactly like this function.
    if (payload.type === "VIEW") trackEvent("product_view", { productId: payload.productId }, { dedupeKey: payload.productId, windowMs: 30 * 60_000 });
    else if (payload.type === "CLICK") trackEvent("product_click", { productId: payload.productId }, { dedupeKey: payload.productId, windowMs: 2_000 });
    else trackAddToCartEvent(payload.productId, payload.productVariationId);

    const url = `${siteConfig.publicBaseUrl}${endpoints.analytics.productEvent}`;
    const body = JSON.stringify(payload);
    void getCsrfToken(siteConfig.publicBaseUrl).then((csrf) => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authContextHeaders("customer", csrf) },
      body,
      keepalive: true,
      credentials: "include",
    })).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export const trackProductClick = (productId?: string | null) =>
  productId ? trackProductEvent({ type: "CLICK", productId }) : false;

export const trackProductAddToCart = (productId?: string | null, productVariationId?: string | null) =>
  productId ? trackProductEvent({ type: "ADD_TO_CART", productId, productVariationId }) : false;
