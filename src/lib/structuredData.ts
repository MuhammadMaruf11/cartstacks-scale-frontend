import { absoluteImage, clipText, plainText } from "@/lib/seoPolicy";

// ============================================================================
// JSON-LD builders (P8). Pure: every value comes from the data passed in, which
// is the same server-side data the page renders. Nothing is invented — a field
// with no real value is OMITTED rather than guessed.
//
// Valid structured data makes a page ELIGIBLE for rich results; it does not
// guarantee them.
// ============================================================================

/** ISO-4217 code of the storefront's single currency (prices are shown as ৳). */
export const STORE_CURRENCY = "BDT";

/**
 * Serialise for a <script type="application/ld+json"> body. Escapes `<` (so a
 * product name containing "</script>" cannot close the tag), `>` / `&` and the
 * two line separators that are legal in JSON but break some JS parsers.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

const money = (n: number) => Number(n.toFixed(2));
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

interface Variation {
  sku?: string | null;
  price?: unknown;
  salePrice?: unknown;
  effectivePrice?: unknown;
  inventory?: { quantity?: unknown } | null;
}

/** Same rule the product page uses for the visible price (ProductRight.resolveDisplayPrice). */
export function variationDisplayPrice(v: Variation): number | undefined {
  for (const c of [v.effectivePrice, v.salePrice, v.price]) {
    if (c !== null && c !== undefined && c !== "") {
      const n = Number(c);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

export interface ReviewSummary {
  average: number;
  count: number;
}

export interface ProductJsonLdInput {
  product: any; // the public product payload the page renders
  /** absolute canonical URL of the product page, when the site URL is configured */
  url?: string;
  reviewSummary?: ReviewSummary | null;
}

export function buildProductJsonLd({ product, url, reviewSummary }: ProductJsonLdInput): Record<string, unknown> | null {
  const name = typeof product?.name === "string" ? product.name.trim() : "";
  if (!name) return null;

  const images = Array.from(
    new Set([product.thumbnail, ...(Array.isArray(product.gallery) ? product.gallery : [])].map((i) => absoluteImage(i)).filter(Boolean)),
  ).slice(0, 10) as string[];

  const description = clipText(plainText(product.shortDescription) || plainText(product.longDescription), 5000);
  const variations: Variation[] = Array.isArray(product.variations) ? product.variations : [];

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    ...(url ? { url } : {}),
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    ...(product.sku ? { sku: String(product.sku) } : {}),
    ...(product.brand?.name ? { brand: { "@type": "Brand", name: String(product.brand.name) } } : {}),
  };

  // Offers — mirrors the page: a product the PDP shows as "Unavailable" (flagged
  // unavailable, or no variations) gets NO offer, never a fake active one.
  const unavailable = !!product.isUnavailable || variations.length === 0;
  if (!unavailable) {
    const offers = variations
      .map((v) => {
        const price = variationDisplayPrice(v);
        if (!isNum(price) || price < 0) return null;
        const qty = Number(v.inventory?.quantity ?? 0);
        return {
          "@type": "Offer",
          priceCurrency: STORE_CURRENCY,
          price: money(price),
          availability: qty > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          ...(url ? { url } : {}),
          ...(v.sku ? { sku: String(v.sku) } : {}),
        };
      })
      .filter(Boolean) as Record<string, unknown>[];

    if (offers.length === 1) {
      data.offers = offers[0];
    } else if (offers.length > 1) {
      const prices = offers.map((o) => o.price as number);
      data.offers = {
        "@type": "AggregateOffer",
        priceCurrency: STORE_CURRENCY,
        lowPrice: Math.min(...prices),
        highPrice: Math.max(...prices),
        offerCount: offers.length,
        offers,
      };
    }
  }

  // Only genuine, visible (moderated) reviews: no data -> no rating markup.
  if (reviewSummary && isNum(reviewSummary.count) && reviewSummary.count > 0 && isNum(reviewSummary.average) && reviewSummary.average >= 1 && reviewSummary.average <= 5) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: reviewSummary.average,
      reviewCount: reviewSummary.count,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return data;
}

export interface Crumb {
  name: string;
  /** absolute URL; may be omitted for the current (last) page */
  url?: string;
}

export function buildBreadcrumbJsonLd(crumbs: Crumb[]): Record<string, unknown> | null {
  const items = crumbs.filter((c) => c.name?.trim());
  if (items.length < 2) return null;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name.trim(),
      ...(c.url ? { item: c.url } : {}),
    })),
  };
}

export interface OrganizationInput {
  name: string;
  url?: string;
  logo?: string | null;
  phone?: string | null;
  email?: string | null;
  /** social profile URLs configured by the admin (non-http values are dropped) */
  socialUrls?: (string | null | undefined)[];
}

/** OnlineStore (an Organization subtype) from the store's own configured business info only. */
export function buildOrganizationJsonLd(o: OrganizationInput): Record<string, unknown> | null {
  const name = o.name?.trim();
  if (!name) return null;
  const sameAs = Array.from(new Set((o.socialUrls ?? []).map((u) => (u ?? "").trim()).filter((u) => /^https?:\/\/\S+$/i.test(u))));
  const phone = o.phone?.trim();
  const email = o.email?.trim();
  const logo = absoluteImage(o.logo);
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name,
    ...(o.url ? { url: o.url } : {}),
    ...(logo ? { logo } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(phone || email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            ...(phone ? { telephone: phone } : {}),
            ...(email ? { email } : {}),
          },
        }
      : {}),
  };
}

export function buildWebSiteJsonLd(name: string, url?: string): Record<string, unknown> | null {
  if (!name?.trim() || !url) return null;
  return { "@context": "https://schema.org", "@type": "WebSite", name: name.trim(), url };
}
