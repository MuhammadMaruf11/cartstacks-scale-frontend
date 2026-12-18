"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { trackProductClick } from "@/lib/productEventTracker";

// MINI PHASE 14B - a next/link that reports a listing click-through for `productId`. A tiny client component so server-rendered
// listings (e.g. the Home shop showcase) can use it without becoming client components themselves.
export default function TrackedProductLink({
  productId,
  onClick,
  ...rest
}: ComponentProps<typeof Link> & { productId?: string | null }) {
  return (
    <Link
      {...rest}
      onClick={(e) => {
        trackProductClick(productId);
        onClick?.(e);
      }}
    />
  );
}
