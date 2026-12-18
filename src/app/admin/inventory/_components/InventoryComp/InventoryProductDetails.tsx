/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React from "react";
import { Skeleton, Empty } from "antd";
import { useInventory } from "@/hooks/useInventory";
import ProductDetailComp from "./ProductDetailsComp";

const InventoryProductDetails = ({ id }: { id: string }) => {
  // The inventory list endpoint already includes full variation/product
  // details — reused here filtered to the one record, avoiding a second
  // endpoint just for this page.
  const { data, isLoading } = useInventory({ page: 1, limit: 1000 });
  const rows = data?.data?.data ?? data?.data ?? [];

  const record = rows.find((r: any) => r.id === id);

  if (isLoading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (!record) return <Empty description="Inventory item not found" />;

  const variation = record.productVariation;
  const product = variation?.product;
  // DYNAMIC ATTRIBUTE ENGINE: the old color/size/unit relations are gone; a
  // variation's identity is now its attribute values ("Red / XL", "128 GB / 8 GB").
  const variantText = [...(variation?.attributeValues ?? [])]
    .sort(
      (a: any, b: any) =>
        (a.attribute?.sortOrder ?? 0) - (b.attribute?.sortOrder ?? 0) ||
        (a.attribute?.name ?? "").localeCompare(b.attribute?.name ?? ""),
    )
    .map((v: any) => v.option?.label ?? v.customValue ?? "")
    .filter(Boolean)
    .join(" / ");
  const mapped = {
    productDetails: [
      {
        image: product?.thumbnail || "/placeholder-product.png",
        name: product?.name ?? "Unknown product",
        category: product?.category?.name ?? "—",
        brand: "—",
        unit: "—",
        price: `৳${Number(variation?.price ?? 0).toLocaleString("en-BD")}`,
        discount: variation?.salePrice
          ? `৳${Number(variation.price - variation.salePrice).toLocaleString("en-BD")} off`
          : "—",
        variants: [
          {
            barcode: variation?.sku ?? "—",
            color: "",
            size: variantText,
            purchasePrice: `৳ ${Number(variation?.purchasePrice ?? variation?.purchasePrice ?? 0).toLocaleString("en-BD")}`,
            sellingPrice: `৳ ${Number(variation?.price ?? variation?.price ?? 0).toLocaleString("en-BD")}`,
            discountedSellingPrice: `৳ ${Number(variation?.salePrice ?? variation?.salePrice ?? 0).toLocaleString("en-BD")}`,
            qty: record.quantity,
          },
        ],
      },
    ],
  };

  return <ProductDetailComp data={mapped as any} />;
};

export default InventoryProductDetails;
