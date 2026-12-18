"use client";

import React from "react";
import Image from "next/image";
import { ProductDetailType } from "../constant/ProductDetailsData";

interface ProductDetailCompProps {
  data: ProductDetailType;
}

const ProductDetailComp: React.FC<ProductDetailCompProps> = ({ data }) => {
  // Extracting the first item since it's an array now
  const product = data.productDetails[0];
  return (
    <div className="bg-white p-6 rounded-xl shadow-sm ">
      <h2 className="text-lg font-bold text-text-secondary border-b pb-3">
        Products Details
      </h2>

      {/* Top Section: Image and Info Table */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-4 bg-surface-bg border border-border-subtle rounded-lg p-4 flex items-center justify-center">
          <Image
            width={300}
            height={300}
            src={product.image}
            alt={product.name}
            className="max-h-87.5 object-contain rounded"
          />
        </div>

        <div className="md:col-span-8 space-y-6">
          <div className="border border-border-subtle rounded-lg overflow-hidden">
            <div className="bg-surface-muted px-4 py-2 font-bold text-text-secondary text-sm border-b">
              Product Details
            </div>
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b">
                  <td className="p-3 font-semibold text-text-secondary/80 w-1/4">
                    Name
                  </td>
                  <td className="p-3 text-text-secondary">{product.name}</td>
                </tr>
                <tr className="border-b">
                  <td className="p-3 font-semibold text-text-secondary/80">Category</td>
                  <td className="p-3 text-text-secondary">{product.category}</td>
                </tr>
                <tr className="border-b">
                  <td className="p-3 font-semibold text-text-secondary/80">Brand</td>
                  <td className="p-3 text-text-secondary">{product.brand}</td>
                </tr>
                <tr className="border-b">
                  <td className="p-3 font-semibold text-text-secondary/80">Unit</td>
                  <td className="p-3 text-text-secondary">{product.unit}</td>
                </tr>
                <tr className="border-b">
                  <td className="p-3 font-semibold text-text-secondary/80">Price</td>
                  <td className="p-3 text-text-secondary">{product.price}</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-text-secondary/80">Discount</td>
                  <td className="p-3 text-text-secondary">{product.discount}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Variants Sub-table */}
      <div className="border border-border-subtle rounded-lg overflow-hidden">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-surface-bg border-b border-border-subtle text-text-secondary">
              <th className="p-3 font-bold border-r">SKU</th>
              <th className="p-3 font-bold border-r">Color</th>
              <th className="p-3 font-bold border-r">Size</th>
              <th className="p-3 font-bold border-r">Purchase Price</th>
              <th className="p-3 font-bold border-r">Selling Price</th>
              <th className="p-3 font-bold border-r">D. Selling Price</th>
              <th className="p-3 font-bold">Qty</th>
            </tr>
          </thead>
          <tbody>
            {product?.variants?.map((v, index) => (
              <tr key={index} className="border-b border-border-subtle">
                <td className="p-3 border-r">{v.barcode}</td>
                <td className="p-3 border-r">{v.color || ""}</td>
                <td className="p-3 border-r">{v.size}</td>
                <td className="p-3 border-r">{v.purchasePrice}</td>
                <td className="p-3 border-r">{v.sellingPrice}</td>
                <td className="p-3 border-r">{v.discountedSellingPrice}</td>
                <td className="p-3">{v.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductDetailComp;
