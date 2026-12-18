"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import BuyText from "./BuyText";
import QuickViewModal from "@/components/ui/QuickViewModal";
import { useProductCardPurchase } from "@/hooks/useProductCardPurchase";
import WishlistButton from "@/components/ui/WishlistButton";
import { ProductProps } from "@/types";
import { trackProductClick } from "@/lib/productEventTracker";

// PRODUCT CARD → QUICK VIEW (see latest audit, Priority 4) — replaces the
// old direct "Add to Cart" button (which always added the product's
// *default* variation with no variant/quantity selection) with a Quick
// View trigger. See QuickViewModal.tsx for why this is not a second
// pricing/stock/cart implementation.
export default function ProductCard({ product }: { product: ProductProps }) {
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  // Mini Phase 06: the purchase button. 2+ variations -> Quick View, exactly 1 -> direct Add to Cart (see useProductCardPurchase).
  const purchase = useProductCardPurchase(product);
  // MINI PHASE 14B - listing click-through (opening the product page or Quick View from this card).
  const onOpen = () => trackProductClick(product.id);
  const imageSrc =
    typeof product.image === "string" && product.image.startsWith("http")
      ? product.image
      : "/images/placeholder.avif";
  const sellingPrice = product.costPrice ?? 0;
  const costPrice = product.price ?? 0;
  // PRODUCT CARD PRICE DISPLAY FIX (see latest audit, item 13) — the
  // strike-through "original price" span below was rendered
  // unconditionally, regardless of whether there was an actual discount;
  // only the "% OFF" badge was gated. A product with no promotion at all
  // (sellingPrice === costPrice) showed a misleading duplicate
  // strike-through of its own price. `hasDiscount` now gates both the
  // strike-through price and the badge together — same authoritative
  // pricing data (product.costPrice is the backend's resolved
  // effectivePrice, product.price is the regular price — see
  // productTransformer.ts), no new calculation.
  const hasDiscount = costPrice > sellingPrice;
  const discountPercentage = hasDiscount
    ? Math.round(((costPrice - sellingPrice) / costPrice) * 100)
    : 0;

  const fmt = (n: number) => `৳ ${Number(n).toLocaleString("en-BD")}`;

  return (
    <div className="store-card product-card-wrap group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-white p-2.5 shadow-xs transition-[border-color,box-shadow] duration-200 hover:border-primary/30 hover:shadow-md sm:p-3">
      <div className="relative">
        {/* WISHLIST (Prompt 5–6) — heart toggle; guests are sent to log in */}
        <WishlistButton
          productId={product.id}
          className="absolute right-2 top-2 z-10 p-1.5!"
        />
        {hasDiscount && (
          <span className="pointer-events-none absolute left-2 bottom-2 z-10 rounded bg-badge-discount px-1.5 py-0.5 text-[10px] font-bold text-white">
            {discountPercentage}% OFF
          </span>
        )}
        {product.featured && (
          <span className="badge-featured pointer-events-none absolute right-2 top-2 z-10 rounded px-1.5 py-0.5 text-[10px] font-bold text-white">Featured</span>
        )}
        <Link
          className="relative block aspect-square w-full overflow-hidden rounded-xl bg-surface-muted"
          href={`/products/${product.slug}`}
          aria-label={product.name || "View product"}
          tabIndex={-1}
          onClick={onOpen}
        >
          <Image
            src={imageSrc}
            alt={product.name || "Product Image"}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none sm:p-3"
          />
        </Link>
      </div>

      <div className="mt-3 flex flex-1 flex-col px-0.5">
        <h3 className="mb-2 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-foreground transition hover:text-secondary sm:text-[15px]">
          <Link href={`/products/${product.slug}`} onClick={onOpen}>
            {product.name}
          </Link>
        </h3>

        <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
          <span className="text-base font-extrabold tracking-tight text-primary sm:text-lg">
            {fmt(sellingPrice)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-secondary line-through">
              <span className="sr-only">Original price </span>
              {fmt(costPrice)}
            </span>
          )}
        </div>

        <div className="mt-auto grid grid-cols-2 gap-1.5">
          {/* MINI PHASE 06 - purchase button: Select Options (2+ variations -> Quick View) / Add to Cart (1 variation, direct) */}
          <button
            type="button"
            onClick={purchase.onPurchase}
            disabled={purchase.disabled}
            aria-busy={purchase.busy}
            aria-label={`${purchase.label}: ${product.name ?? "product"}`}
            className="inline-flex min-h-10 min-w-0 items-center justify-center rounded-lg bg-primary px-1 text-center text-[10px] font-semibold leading-tight text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:px-2 sm:text-xs"
          >
            {purchase.label}
          </button>

          <Link
            href={`/products/${product.slug}`}
            onClick={onOpen}
            className="inline-flex min-h-10 min-w-0 items-center justify-center rounded-lg bg-secondary px-1 text-center text-[10px] font-bold leading-tight text-white shadow-xs transition hover:bg-secondary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:px-2 sm:text-xs"
          >
            <BuyText />
          </Link>
        </div>
      </div>

      {(quickViewOpen || purchase.quickViewOpen) && product.id && (
        <QuickViewModal
          productId={product.id}
          onClose={() => {
            setQuickViewOpen(false);
            purchase.closeQuickView();
          }}
        />
      )}
    </div>
  );
}
