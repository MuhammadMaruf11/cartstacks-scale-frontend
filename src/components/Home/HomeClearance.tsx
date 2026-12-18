import type { ProductProps } from "@/types";
import HomeSectionHeader from "./HomeSectionHeader";
import LiveProductTile from "./LiveProductTile";
import ProductRail from "./ProductRail";
import { CollectionBanner, type CollectionBannerProps } from "./HomeCollection";

const MAX = 12;

// Clearance — real discounted products (regular price above selling price),
// deepest discounts first. Omitted when nothing is discounted.
export default function HomeClearance({
  products,
  title = "Clearance Sale",
  subtitle = "Products currently priced below their regular price",
  limit,
  keepOrder = false,
  banner,
}: {
  products: ProductProps[];
  title?: string;
  subtitle?: string;
  limit?: number | null;
  /** hand-picked products keep the admin's order instead of deepest-discount-first */
  keepOrder?: boolean;
  banner?: CollectionBannerProps;
}) {
  const discounted = products
    .filter((p) => (p.price ?? 0) > (p.costPrice ?? 0) && (p.costPrice ?? 0) > 0)
    .sort((a, b) =>
      keepOrder
        ? 0
        : (b.price! - b.costPrice!) / b.price! - (a.price! - a.costPrice!) / a.price!,
    )
    .slice(0, limit && limit > 0 ? limit : MAX);
  if (discounted.length === 0) return null;
  return (
    <section
      id="clearance-sale-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden"
    >
      <HomeSectionHeader
        icon="sell"
        tileClassName="bg-badge-discount/10 text-badge-discount"
        title={title}
        badges={[{ text: "DISCOUNTED", className: "bg-badge-discount text-white" }]}
        subtitle={subtitle}
        href="/products"
        linkLabel="View All Products"
      />
      {banner ? <CollectionBanner {...banner} /> : null}
      <ProductRail
        items={discounted.map((product, i) => (
          <LiveProductTile
            key={product.id ?? product.slug ?? i}
            product={product}
            showCategory
          />
        ))}
      />
    </section>
  );
}
