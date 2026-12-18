"use client";

import { useWishlistToggle } from "@/hooks/useWishlist";
import HomeIcon from "../Home/HomeIcon";

// Heart toggle used on product cards and the Product Details gallery. State
// comes from the shared wishlist-ids query; a guest is sent to log in (see
// useWishlistToggle). stopPropagation/preventDefault keep it from triggering
// the card's link.
export default function WishlistButton({
  productId,
  className = "",
}: {
  productId?: string;
  className?: string;
}) {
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
      className={`flex h-12 w-12 items-center justify-center rounded-full shadow-xs transition-colors ${className} ${
        isWished
          ? "bg-primary/15 text-primary"
          : "bg-white/90 text-text-secondary hover:text-primary"
      }`}
    >
      <HomeIcon
        name={isWished ? "favorite" : "favorite_border"}
        className="text-2xl"
      />
    </button>
  );
}
