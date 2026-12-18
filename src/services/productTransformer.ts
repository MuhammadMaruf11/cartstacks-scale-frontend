/* eslint-disable @typescript-eslint/no-explicit-any */
import { ProductProps } from "@/types";

// Maps a raw product record from GET /v1/products into the shape the
// storefront's product cards expect, picking a sensible default variation
// (prefers one that's actually in stock).
export function mapProductToCardProps(p: any): any {
  const variations = p.variations ?? [];
  const defaultVariation =
    variations.find((v: any) => (v.inventory?.quantity ?? 0) > 0) ??
    variations[0];

  // stores: [{ store: { id, name, slug, isActive } }] থেকে সরাসরি store অবজেক্টগুলো এক্সট্র্যাক্ট করা
  const rawStores = (p.stores ?? []).map((s: any) => s.store).filter(Boolean);
  const primaryStore = rawStores[0] ?? null;

  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    price: Number(defaultVariation?.price ?? 0),
    costPrice: Number(
      defaultVariation?.effectivePrice ??
        defaultVariation?.salePrice ??
        defaultVariation?.price ??
        0,
    ),
    stockQty: defaultVariation?.inventory?.quantity ?? 0,
    image: p.thumbnail || p.gallery?.[0],
    isActive: p.isActive,
    category: p.category?.name,
    featured: p.isFeatured,
    updatedAt: p.updatedAt,
    defaultVariationId: defaultVariation?.id,
    // MINI PHASE 06: what the card's purchase button needs to route Add to Cart / Quick View without a request first.
    // undefined (list row carried no variations) = unknown, the button then asks the product endpoint on click.
    variationCount: Array.isArray(p.variations) ? p.variations.length : undefined,
    inStock: Array.isArray(p.variations)
      ? p.variations.some((v: any) => (v.inventory?.quantity ?? 0) > 0)
      : undefined,
    weight: defaultVariation?.weight ?? undefined,

    // BRAND ADDITION
    brand: p.brand
      ? {
          id: p.brand.id,
          name: p.brand.name,
          slug: p.brand.slug,
          isActive: p.brand.isActive,
        }
      : null,

    // STORES / SHOPS ADDITION
    stores: rawStores, // শপের পুরো অ্যারে
    shop: primaryStore, // প্রাইমারি শপ অবজেক্ট (যদি থাকে)
    shopId: primaryStore?.id ?? null, // সরাসরি HomeShopShowcase-এ ফিল্টার করার সুবিধার্থে
  };
}

export function buildHomeData(products: any[] | unknown) {
  const safeProducts: ProductProps[] = (
    Array.isArray(products) ? products : []
  ).map(mapProductToCardProps);

  const byCategory: Record<string, ProductProps[]> = {};
  const bestSelling: ProductProps[] = [];
  const featured: ProductProps[] = [];
  const newArrivals: ProductProps[] = [];
  const accessories: ProductProps[] = [];

  for (const p of safeProducts) {
    const cat = p.category || "uncategorized";

    if (!byCategory[cat]) {
      byCategory[cat] = [];
    }

    byCategory[cat].push(p);

    if (p.featured) {
      featured.push(p);
    }

    newArrivals.push(p);
  }

  return {
    bestSelling,
    featured,
    newArrivals,
    accessories,
    byCategory,
  };
}
