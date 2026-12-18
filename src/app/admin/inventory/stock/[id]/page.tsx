"use client";

import { use } from "react";
import InventoryProductDetails from "../../_components/InventoryComp/InventoryProductDetails";

const ProductDetailsPage = ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = use(params);
  return (
    <div className="">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Product Details</h1>
        <div className="admin-page-desc text-sm text-text-secondary/80">
          View detailed information about the product
        </div>
</div>
      </div>
      <InventoryProductDetails id={id} />
    </div>
  );
};

export default ProductDetailsPage;
