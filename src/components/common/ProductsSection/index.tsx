import ProductGrid from "../ProductsGrid";
import { ProductProps } from "@/types";
import SeeAllButton from "./SeeAllButton";

export default function ProductsSection({
  products,
  sectionTitle,
}: {
  products?: ProductProps[];
  sectionTitle: string;
}) {

  return (
    <section className="bg-white py-14">
      <h2 className="text-4xl font-black mb-10 text-center uppercase">
        {sectionTitle}
      </h2>

      <div className="container mx-auto lg:px-5 px-3">
        <ProductGrid data={products} />
      </div>

      {products && products.length > 5 && <SeeAllButton href="/products" />}
    </section>
  );
}
