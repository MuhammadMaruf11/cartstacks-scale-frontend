/* eslint-disable @typescript-eslint/no-explicit-any */
import Image from "next/image";
import Link from "next/link";
import TrackedProductLink from "@/components/common/TrackedProductLink";
import { safeImageSrc } from "@/lib/slug";
import type { PublicShopCard } from "@/services/shopPublicService";
import type { ProductProps } from "@/types";
import HomeIcon from "./HomeIcon";
import HomeSectionHeader from "./HomeSectionHeader";
import { FaArrowRight } from "react-icons/fa";

const countsLabel = (s: PublicShopCard) => {
  const parts: string[] = [];
  const { products, categories, brands } = (s as any)._count ?? {
    products: 0,
    categories: 0,
    brands: 0,
  };

  const coveredCategoryCount = (s as any).coveredCategoryCount ?? categories;

  if (products > 0)
    parts.push(`${products} ${products === 1 ? "Product" : "Products"}`);
  if (coveredCategoryCount > 0)
    parts.push(
      `${coveredCategoryCount} ${
        coveredCategoryCount === 1 ? "Category" : "Categories"
      }`,
    );
  if (brands > 0) parts.push(`${brands} ${brands === 1 ? "Brand" : "Brands"}`);
  return parts.join(" · ");
};

function ShopImage({
  shop,
  sizes,
  className,
}: {
  shop: any;
  sizes: string;
  className?: string;
}) {
  const cover = safeImageSrc(shop.coverImage);
  const logo = safeImageSrc(shop.logo);
  const banner = safeImageSrc(shop.bannerImage);
  const src = cover ?? banner ?? logo;

  if (!src) {
    return (
      <div
        aria-hidden="true"
        className="flex h-full w-full items-center justify-center bg-surface-muted text-3xl font-black text-text-muted"
      >
        {shop.name?.trim().charAt(0).toUpperCase() || "?"}
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={cover ? `${shop.name} cover` : shop.name}
      fill
      sizes={sizes}
      className={
        className ?? (cover || banner ? "object-cover" : "object-contain p-4")
      }
    />
  );
}

interface HomeShopShowcaseProps {
  shops: PublicShopCard[];
  products?: ProductProps[];
  title?: string;
  subtitle?: string;
}

export default function HomeShopShowcase({
  shops,
  products = [],
  title,
  subtitle,
}: HomeShopShowcaseProps) {
  if (!shops || shops.length === 0) return null;

  return (
    <section
      id="official-shops-showcase"
      className="mx-auto flex w-full max-w-430 flex-col gap-6"
    >
      {title ? (
        <div className="px-4">
          <HomeSectionHeader icon="storefront" tileClassName="bg-primary/10 text-primary" title={title} subtitle={subtitle} />
        </div>
      ) : null}
      <div className="flex flex-col gap-6 px-4">
        {shops.map((shop) => {
          // 1. Check if shop has direct nested products from API
          let shopProducts = (shop as any).products ?? [];

          // 2. Strict Filter using shopId, shop_id, store relation or slug matching
          if (!shopProducts || shopProducts.length === 0) {
            shopProducts = products.filter((p: any) => {
              // Check various formats product might hold store/shop reference
              const matchesDirectId =
                p.shopId === shop.id ||
                p.shop_id === shop.id ||
                p.shop?.id === shop.id;

              const matchesSlug =
                (p.shop?.slug && shop.slug && p.shop.slug === shop.slug) ||
                (p.store?.slug && shop.slug && p.store.slug === shop.slug);

              // Check junction array format: p.stores = [{ store: { id: '...' } }]
              const matchesJunctionStores =
                Array.isArray(p.stores) &&
                p.stores.some(
                  (st: any) =>
                    st.store?.id === shop.id || st.store?.slug === shop.slug,
                );

              return matchesDirectId || matchesSlug || matchesJunctionStores;
            });
          }

          const gridProducts = shopProducts.slice(0, 6);

          return (
            <div key={shop.id} className="flex flex-col gap-3 w-full">
              {/* Section Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                    <HomeIcon name="storefront" className="text-[20px]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[16px] font-bold text-primary">
                        {shop.name} Showroom
                      </h3>
                      <span className="bg-secondary text-white text-[9px] px-1.5 py-0.5 rounded font-extrabold">
                        OFFICIAL DEALER
                      </span>
                    </div>
                    <span className="text-[11px] text-text-secondary">
                      {shop.description || countsLabel(shop)}
                    </span>
                  </div>
                </div>
                <Link
                  className="text-[12px] text-secondary font-semibold flex items-center gap-0.5 hover:underline"
                  href={`/shops/${shop.slug}`}
                >
                  Explore {shop.name}
                  <span className="material-symbols-outlined text-[16px]">
                    <FaArrowRight />
                  </span>
                </Link>
              </div>

              {/* Featured Grid Layout */}
              <div className="grid grid-cols-1 xl:grid-cols-5 gap-3.5">
                {/* Left: Big Feature Card (Spans 2 columns) */}
                <div className="xl:col-span-2 bg-white rounded-2xl p-4 border border-border-subtle shadow-xs flex flex-col justify-between relative overflow-hidden group">
                  <div>
                    <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-surface-muted mb-3">
                      <ShopImage
                        shop={shop}
                        sizes="(min-width: 1280px) 40vw, 100vw"
                      />
                      {shop.logo && (
                        <div className="absolute bottom-2 left-2 h-10 w-10 overflow-hidden rounded-full border-2 border-white bg-white shadow-xs z-10">
                          <Image
                            src={safeImageSrc(shop.logo) || ""}
                            alt={shop.name}
                            width={40}
                            height={40}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <span className="absolute top-2.5 left-2.5 bg-secondary text-white text-[10px] px-2 py-0.5 rounded font-bold shadow-xs">
                        Official Store
                      </span>
                    </div>
                    <Link
                      href={`/shops/${shop.slug}`}
                      className="group-hover:text-secondary transition-colors"
                    >
                      <h4 className="text-[18px] font-extrabold text-primary">
                        {shop.name} Showcase &amp; Collections
                      </h4>
                    </Link>
                    <p className="text-[12px] text-text-secondary line-clamp-2 mt-1">
                      {shop.description ||
                        "Browse certified products, genuine parts and accessories directly from this official brand store."}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border-subtle">
                    <div>
                      <span className="text-[14px] font-bold text-primary">
                        {countsLabel(shop)}
                      </span>
                      <span className="text-[11px] text-text-muted block font-medium">
                        Verified Partner
                      </span>
                    </div>
                    <Link
                      href={`/shops/${shop.slug}`}
                      className="h-9 px-4 rounded-xl bg-primary hover:bg-orange-700 text-white font-bold text-[12px] shadow-xs flex items-center gap-1 transition-colors"
                    >
                      <HomeIcon name="storefront" className="text-[16px]" />
                      Visit Store
                    </Link>
                  </div>
                </div>

                {/* Right: 6-Card Grid (Spans 3 columns) */}
                <div className="xl:col-span-3">
                  {gridProducts && gridProducts.length > 0 ? (
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      {gridProducts.map((product: any, pIdx: number) => {
                        const image = safeImageSrc(
                          product.images?.[0]?.url ||
                            product.images?.[0] ||
                            product.image ||
                            product.thumbnail,
                        );
                        return (
                          <div
                            key={product.id || pIdx}
                            className="bg-white rounded-xl p-3 shadow-xs border border-border-subtle flex flex-col justify-between"
                          >
                            <div>
                              <TrackedProductLink productId={product.id} href={`/products/${product.slug}`}>
                                <div className="relative w-full aspect-square rounded-lg overflow-hidden bg-surface-muted mb-2">
                                  {image ? (
                                    <Image
                                      src={image}
                                      alt={product.name}
                                      fill
                                      sizes="(min-width: 1280px) 15vw, (min-width: 640px) 25vw, 50vw"
                                      className="object-cover transition-transform duration-300 hover:scale-105"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-xs text-text-muted">
                                      No Image
                                    </div>
                                  )}
                                  {product.badge && (
                                    <span className="absolute top-1.5 left-1.5 bg-secondary text-white text-[9px] px-1.5 py-0.5 rounded font-bold shadow-xs">
                                      {product.badge}
                                    </span>
                                  )}
                                </div>
                              </TrackedProductLink>
                              <TrackedProductLink productId={product.id} href={`/products/${product.slug}`}>
                                <h4 className="text-[13px] font-bold text-primary line-clamp-1 hover:text-secondary transition-colors">
                                  {product.name}
                                </h4>
                              </TrackedProductLink>
                              <span className="text-[14px] font-extrabold text-primary block mt-1">
                                ৳{product.price ?? product.salePrice ?? 0}
                              </span>
                            </div>

                            <div className="mt-2.5 grid grid-cols-2 gap-1.5 w-full">
                              <TrackedProductLink productId={product.id}
                                href={`/products/${product.slug}`}
                                className="h-7 rounded-lg bg-primary hover:bg-orange-700 text-white text-[10px] font-bold flex items-center justify-center gap-0.5 shadow-xs transition-colors"
                              >
                                <span className="material-symbols-outlined text-[13px]">
                                  shopping_cart
                                </span>
                                View
                              </TrackedProductLink>
                              <TrackedProductLink productId={product.id}
                                href={`/products/${product.slug}`}
                                className="h-7 rounded-lg bg-secondary hover:bg-secondary/90 text-white text-[10px] font-bold flex items-center justify-center gap-0.5 shadow-xs transition-colors"
                              >
                                <span className="material-symbols-outlined text-[13px]">
                                  bolt
                                </span>
                                Buy
                              </TrackedProductLink>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex h-full min-h-55 w-full items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-muted/20 text-xs text-text-muted">
                      No products listed for this shop yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
