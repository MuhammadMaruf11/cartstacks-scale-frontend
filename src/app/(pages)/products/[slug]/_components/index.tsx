/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState } from "react";
import Link from "next/link";
import ProductLeft from "./ProductLeft";
import ProductRight from "./ProductRight";
import ProductTabs from "./ProductTabs";
import type { ShippingReturnsContent } from "@/lib/productPolicies";
import { useProductLive } from "@/hooks/useProductLive";
import useTrackProductView from "@/hooks/useTrackProductView";
// hp-press micro-interaction
import "@/components/Home/home.css";

export default function ProductDetails({
  product: initialProduct,
  shippingReturns,
  shareUrl,
}: {
  product: any;
  shippingReturns: ShippingReturnsContent;
  /** canonical product URL for Copy link / Share (see page.tsx) */
  shareUrl?: string;
}) {
  const product = useProductLive<any>(initialProduct);
  // MINI PHASE 14B - one product VIEW event per visit (see hooks/useTrackProductView.ts).
  useTrackProductView(initialProduct?.id);
  const [selectedVariation, setSelectedVariation] = useState<any>(null);

  const variantImage = selectedVariation?.image;
  const baseImages = [product?.thumbnail, ...(product?.gallery ?? [])].filter(
    Boolean,
  );
  const images =
    variantImage && !baseImages.includes(variantImage)
      ? [variantImage, ...baseImages]
      : baseImages;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-10 space-y-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-text-secondary">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-primary hover:underline">
              Home
            </Link>
          </li>
          {product?.category?.slug && (
            <>
              <li aria-hidden="true" className="text-text-muted">
                /
              </li>
              <li>
                <Link
                  href={`/categories/${product.category.slug}`}
                  className="hover:text-primary hover:underline"
                >
                  {product.category.name}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true" className="text-text-muted">
            /
          </li>
          <li
            aria-current="page"
            className="min-w-0 max-w-[60vw] truncate font-semibold text-primary sm:max-w-md"
          >
            {product?.name}
          </li>
        </ol>
      </nav>

      {/* Top Grid: Gallery (Left) & Buy Actions/Specs (Right) */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <ProductLeft
          images={images}
          selectedImage={variantImage}
          productId={product?.id}
          productName={product?.name}
          videoUrl={product?.videoUrl}
        />
        <ProductRight
          product={product}
          onVariationChange={setSelectedVariation}
          shareUrl={shareUrl}
        />
      </div>

      {/* Bottom section: Description, Shipping & Returns, FAQ & Specifications, Customer Questions, Reviews */}
      <ProductTabs product={product} shippingReturns={shippingReturns} />
    </div>
  );
}
