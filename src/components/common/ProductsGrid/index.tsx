"use client";

import { useEffect, useState } from "react";
import ProductCard from "../ProductsCard";
import { ProductProps } from "@/types";

export default function ProductGrid({ data = [] }: { data?: ProductProps[] }) {
  const [limit, setLimit] = useState(2);

  useEffect(() => {
    const updateLimit = () => {
      const width = window.innerWidth;

      if (width >= 1536) {
        setLimit(5);
      } else if (width >= 1024) {
        setLimit(4);
      } else if (width >= 768) {
        setLimit(3);
      } else {
        setLimit(2);
      }
    };

    updateLimit();
    window.addEventListener("resize", updateLimit);

    return () => {
      window.removeEventListener("resize", updateLimit);
    };
  }, []);

  return (
    <section>
      <div className="container mx-auto px-4">
        <div className="storefront-product-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {data.slice(0, limit).map((product, idx) => (
            <ProductCard key={idx} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
