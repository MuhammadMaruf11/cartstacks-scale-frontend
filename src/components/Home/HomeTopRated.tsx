import type { RatedProduct } from "@/services/reviewPublicService";
import HomeSectionHeader from "./HomeSectionHeader";
import LiveProductTile from "./LiveProductTile";
import ProductRail from "./ProductRail";

const MAX = 12;

// Top Rated Products — real products ranked by their real review summary
// (average, then review count). Omitted when nothing has been reviewed.
export default function HomeTopRated({
  rated,
  title = "Top Rated Products",
  subtitle = "Highest rated by customers",
  limit,
}: {
  rated: RatedProduct[];
  title?: string;
  subtitle?: string;
  limit?: number | null;
}) {
  const top = rated.slice(0, limit && limit > 0 ? limit : MAX);
  if (top.length === 0) return null;
  return (
    <section
      id="top-rated-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden"
    >
      <HomeSectionHeader
        icon="star"
        tileClassName="bg-orange-100 text-amber-500"
        title={title}
        subtitle={subtitle}
        href="/products"
        linkLabel="View All Products"
      />
      <ProductRail
        items={top.map(({ product, average, count }, i) => (
          <LiveProductTile
            key={product.id ?? product.slug ?? i}
            product={product}
            rating={{ average, count }}
            showCategory
          />
        ))}
      />
    </section>
  );
}
