"use client";

import { useState } from "react";
import QuickViewModal from "@/components/ui/QuickViewModal";
import { useProductCardPurchase } from "@/hooks/useProductCardPurchase";
import { useWishlistToggle } from "@/hooks/useWishlist";
import { ProductProps } from "@/types";
import HomeIcon from "./HomeIcon";
import ProductTile, { TileButton, TileVariant } from "./ProductTile";
import { trackProductClick } from "@/lib/productEventTracker";
import type { ShowcaseBadge } from "./homeData";

const formatPrice = (n: number) => `৳${n.toLocaleString("en-BD")}`;

// Wishlist heart — same shared wishlist-ids query + login redirect as the
// old product card (see useWishlistToggle), restyled for the Homepage.
function WishHeart({ productId }: { productId?: string }) {
  const { isWished, toggle } = useWishlistToggle(productId);
  if (!productId) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void toggle();
      }}
      aria-pressed={isWished}
      aria-label={isWished ? "Remove from wishlist" : "Add to wishlist"}
      className={`flex h-10 w-10 items-center justify-center rounded-full shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        isWished
          ? "bg-primary/15 text-primary"
          : "bg-white/90 text-text-secondary hover:text-primary"
      }`}
    >
      <HomeIcon
        name={isWished ? "favorite" : "favorite_border"}
        className="text-[16px]"
      />
    </button>
  );
}

// Homepage product card for REAL products. Data semantics are unchanged from
// the previous common/ProductsCard: `costPrice` is the backend-resolved
// selling price and `price` the regular price (see productTransformer.ts);
// the purchase button opens the same Quick View modal for 2+ variations and adds directly for exactly one (Mini Phase 06) and
// "Buy Now" goes to the product page.
export default function LiveProductTile({
  product,
  variant = "rail",
  showCategory = false,
  showNewBadge = false,
  rating,
}: {
  product: ProductProps;
  variant?: TileVariant;
  showCategory?: boolean;
  showNewBadge?: boolean;
  /** Real review summary (only passed where one was fetched). */
  rating?: { average: number; count: number };
}) {
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  // Mini Phase 06: 2+ variations -> Quick View, exactly 1 -> direct Add to Cart (same hook as the grid card).
  const purchase = useProductCardPurchase(product);
  // MINI PHASE 14B - listing click-through (product link, Buy Now link or Quick View on this tile).
  const onOpen = () => trackProductClick(product.id);

  const sellingPrice = product.costPrice ?? 0;
  const regularPrice = product.price ?? 0;
  const hasDiscount = regularPrice > sellingPrice;
  const discountPercentage = hasDiscount
    ? Math.round(((regularPrice - sellingPrice) / regularPrice) * 100)
    : 0;

  const badges: ShowcaseBadge[] = [];
  if (hasDiscount && discountPercentage > 0) {
    badges.push({
      text: `-${discountPercentage}%`,
      tone: "discount",
      pos: "tl",
    });
  }
  if (showNewBadge) badges.push({ text: "NEW", tone: "new", pos: "tl" });
  if (product.featured) badges.push({ text: "FEATURED", tone: "featured", pos: "bl" });
  if (showCategory && product.category) {
    badges.push({ text: product.category, tone: "secondary", pos: "bl" });
  }

  const href = `/products/${product.slug}`;
  const compact = variant === "grid";
  const image =
    typeof product.image === "string" && product.image.startsWith("http")
      ? product.image
      : undefined;

  return (
    <>
      <ProductTile
        name={product.name ?? "Product"}
        href={href}
        image={image}
        price={formatPrice(sellingPrice)}
        oldPrice={hasDiscount ? formatPrice(regularPrice) : undefined}
        badges={badges}
        rating={rating ? rating.average.toFixed(1) : undefined}
        ratingNote={rating ? `(${rating.count})` : undefined}
        variant={variant}
        onOpen={onOpen}
        heart={<WishHeart productId={product.id} />}
        actions={
          <>
            <TileButton
              kind="cart"
              compact={compact}
              label={purchase.label}
              ariaLabel={`${purchase.label}: ${product.name ?? "product"}`}
              onClick={purchase.onPurchase}
              disabled={purchase.disabled}
            />
            <TileButton
              kind="buy"
              compact={compact}
              label="Buy Now"
              href={href}
              onClick={onOpen}
            />
          </>
        }
      />
      {(quickViewOpen || purchase.quickViewOpen) && product.id && (
        <QuickViewModal
          productId={product.id}
          onClose={() => {
            setQuickViewOpen(false);
            purchase.closeQuickView();
          }}
        />
      )}
    </>
  );
}
