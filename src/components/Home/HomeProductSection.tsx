import { ProductProps } from "@/types";
import HomeSectionHeader from "./HomeSectionHeader";
import LiveProductTile from "./LiveProductTile";
import ProductRail from "./ProductRail";

// A product section configured in the admin ("product_sections" setting):
// the admin controls the title, the filter and the order; this only decides
// the heading style from the filter type, following the design's variants.
export default function HomeProductSection({
  title,
  filterType,
  products = [],
}: {
  title: string;
  filterType: string;
  products?: ProductProps[];
}) {
  if (products.length === 0) return null;

  const rail = (
    <ProductRail
      items={products.map((product, i) => (
        <LiveProductTile
          key={product.id ?? product.slug ?? i}
          product={product}
          showCategory
          showNewBadge={filterType === "new-collection"}
        />
      ))}
    />
  );

  let header;
  if (filterType === "new-collection") {
    header = (
      <HomeSectionHeader
        icon="fiber_new"
        tileClassName="bg-emerald-50 text-tertiary"
        title={title}
        badges={[{ text: "JUST IN", className: "bg-tertiary/10 text-tertiary" }]}
        subtitle="Fresh drops & latest arrivals"
        href="/products"
        linkLabel={`View All ${title}`}
      />
    );
  } else if (filterType === "featured") {
    header = (
      <HomeSectionHeader
        icon="trending_up"
        title={title}
        href="/products"
        linkLabel="Explore All"
        showLinkChevron={false}
      />
    );
  } else {
    header = (
      <HomeSectionHeader
        icon="grid_view"
        tileClassName="bg-secondary text-primary"
        title={title}
        href="/products"
        linkLabel="View All"
      />
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden">
      {header}
      {rail}
    </section>
  );
}
