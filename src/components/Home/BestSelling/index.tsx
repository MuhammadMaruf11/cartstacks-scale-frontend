import { ProductProps } from "@/types";
import HomeSectionHeader from "../HomeSectionHeader";
import LiveProductTile from "../LiveProductTile";
import ProductRail from "../ProductRail";

// Best-selling products (isBestSelling) in the design's rolling rail.
const BestSelling = ({
  data = [],
  title = 'Best Selling Products',
  subtitle = 'Highest volume products loved by thousands',
}: {
  data?: ProductProps[];
  title?: string;
  subtitle?: string;
}) => {
  return (
    <section
      id="bestselling-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden"
    >
      <HomeSectionHeader
        icon="local_fire_department"
        tileClassName="bg-orange-100 text-primary"
        title={title}
        badges={[{ text: "BESTSELLERS", className: "bg-badge-flash text-white" }]}
        subtitle={subtitle}
        href="/products"
        linkLabel="Explore All Best Sellers"
      />
      <ProductRail
        items={data.map((product, i) => (
          <LiveProductTile
            key={product.id ?? product.slug ?? i}
            product={product}
            showCategory
          />
        ))}
      />
    </section>
  );
};

export default BestSelling;
