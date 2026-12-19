/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { trackProductAddToCart } from "@/lib/productEventTracker";
import { useState, useEffect, useRef, Dispatch, SetStateAction } from "react";
import { useRouter } from "next/navigation";
import SizeChartModal from "./SizeChartModal";
import toast from "react-hot-toast";
import { useCartStore } from "@/store/cart.store";
import { useBuyNowStore } from "@/store/buyNow.store";
import ShareButtons from "@/components/common/ShareButtons";
import VariantPicker from "@/components/ui/VariantPicker";
import {
  PublicAttributeValue,
  useVariantSelection,
  variantLabel as buildVariantLabel,
} from "@/lib/variantSelection";
import Image from "next/image";
import Link from "next/link";
import HomeIcon from "@/components/Home/HomeIcon";
import { StarRating } from "@/components/ui/StarRating";
import { useProductReviews } from "@/hooks/useReviews";

interface Variation {
  id: string;
  sku?: string;
  price: number;
  salePrice?: number | null;
  effectivePrice?: number;
  discountType?: string;
  discountValue?: number;
  image?: string | null;
  // DYNAMIC ATTRIBUTE ENGINE: replaces the old color/size fields.
  attributeValues?: PublicAttributeValue[] | null;
  weight?: number | null;
  inventory?: { quantity: number } | null;
}

interface ProductRightProps {
  product: any;
  onVariationChange?: Dispatch<SetStateAction<any>>;
  /** canonical product URL (server-computed); see ShareButtons */
  shareUrl?: string;
}

// 12 → "1 year warranty", 18 → "1 year 6 months warranty", 6 → "6 months warranty".
function formatWarranty(months?: number | null): string {
  const m = Number(months);
  if (!Number.isFinite(m) || m <= 0) return "Warranty included";
  const years = Math.floor(m / 12);
  const rest = m % 12;
  const parts = [
    years > 0 ? `${years} year${years > 1 ? "s" : ""}` : "",
    rest > 0 ? `${rest} month${rest > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  return `${parts.join(" ")} warranty`;
}

export default function ProductRight({
  product,
  onVariationChange,
  shareUrl,
}: ProductRightProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const variations: Variation[] = product?.variations ?? [];

  // Start on the first purchasable variation (previously: the first color).
  // Chosen ONCE from the first render's data: live stock updates must not move
  // the customer's selection to a different default variation.
  const [defaultVariationId] = useState(
    () =>
      (
        variations.find((v) => (v.inventory?.quantity ?? 0) > 0) ??
        variations[0]
      )?.id,
  );
  const {
    axes,
    selection,
    select,
    selected: selectedVariation,
    missingAxes,
    isAvailable,
  } = useVariantSelection<Variation>(variations, defaultVariationId);

  const [quantity, setQuantity] = useState(1);
  const [showStickyBar, setShowStickyBar] = useState(false);
  useEffect(() => {
    function handleScroll() {
      const nearBottom =
        window.scrollY + window.innerHeight >
        document.documentElement.scrollHeight - 0;
      setShowStickyBar(window.scrollY > 600 && !nearBottom);
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Hver gang selectedVariation ændrer sig, sendes den op til ProductDetails via onVariationChange
  useEffect(() => {
    if (onVariationChange) {
      onVariationChange(selectedVariation);
    }
  }, [selectedVariation]);

  const { addItem } = useCartStore();
  const { setItem: setBuyNowItem } = useBuyNowStore();
  const router = useRouter();

  const resolveDisplayPrice = (v?: Variation) =>
    v ? Number(v.effectivePrice ?? v.salePrice ?? v.price) : 0;
  const displayPrice = selectedVariation
    ? resolveDisplayPrice(selectedVariation)
    : resolveDisplayPrice(variations[0]);
  const originalPrice = selectedVariation
    ? Number(selectedVariation.price)
    : Number(variations[0]?.price ?? 0);
  const hasDiscount = displayPrice < originalPrice;
  const availableStock = selectedVariation?.inventory?.quantity ?? 0;

  // PURCHASE STATE (Prompt 5–6 audit). Three distinct situations that used to
  // be conflated: the product cannot be bought at all (no variations, or it was
  // deactivated while the page was open — see useProductLive), the customer has
  // not chosen every option yet ("unselected": NOT out of stock), and the chosen
  // combination really is out of stock.
  const unavailable = !!product?.isUnavailable || variations.length === 0;
  const stockState: "unselected" | "in" | "out" = !selectedVariation
    ? "unselected"
    : availableStock > 0
      ? "in"
      : "out";
  const purchaseBlocked = unavailable || stockState === "out";
  // Buy Now = state write + route push; a fast double click used to do both twice.
  const buyNowLock = useRef(false);
  // Same guard for Add to Cart: a fast double click must not add twice.
  const addLock = useRef(false);

  // Shared with the Reviews section (same query key) — no extra request.
  const { data: reviewData } = useProductReviews(product?.id, 1, 5);
  const ratingSummary = reviewData?.summary;

  useEffect(() => {
    // also re-clamps when stock changes live (e.g. admin lowered it)
    setQuantity((q) => Math.min(Math.max(q, 1), Math.max(availableStock, 1)));
  }, [selectedVariation?.id, availableStock]);

  const buildOrderableItem = () => {
    if (unavailable) {
      toast.error("This product is currently unavailable.");
      return null;
    }
    if (missingAxes.length > 0) {
      toast.error(`Please select ${missingAxes[0].name.toLowerCase()} first!`);
      return null;
    }
    if (!selectedVariation) {
      toast.error("This combination isn't available.");
      return null;
    }
    if (availableStock <= 0) {
      toast.error("This item is currently out of stock!");
      return null;
    }
    if (quantity > availableStock) {
      toast.error("Selected quantity is not available right now.");
      return null;
    }

    const variantLabel = buildVariantLabel(selectedVariation, axes);

    return {
      sku: selectedVariation.sku || product.sku || product.id,
      name: product.name,
      price: displayPrice,
      image:
        selectedVariation.image ||
        product.thumbnail ||
        product.gallery?.[0] ||
        "",
      variant: variantLabel,
      productId: product.id,
      availableStock,
      productVariationId: selectedVariation.id,
      weight: selectedVariation.weight ?? undefined,
    };
  };

  const handleAddToCart = () => {
    if (addLock.current) return;
    const item = buildOrderableItem();
    if (!item) return;
    addLock.current = true;
    setTimeout(() => {
      addLock.current = false;
    }, 600);

    // The store is authoritative on whether this exceeds availableStock
    // once merged with whatever quantity of this variation is already in
    // the cart (FINAL V1 POLISH PASS, section 3) — this local check above
    // only catches the case where this add alone exceeds stock, not the
    // cumulative case.
    const outcome = addItem(item, quantity);
    if (outcome.addedQuantity <= 0) {
      toast.error(
        "That variant is already at the maximum available quantity in your cart.",
      );
      return;
    }

    // MINI PHASE 14B - add-to-cart analytics after the store accepted the add (the early return above covers "maxed").
    trackProductAddToCart(item.productId, item.productVariationId);

    const label = item.variant !== "Default" ? ` (${item.variant})` : "";
    if (outcome.capped) {
      toast.success(
        `Added ${outcome.addedQuantity} × ${product.name}${label} to cart (capped at available stock).`,
      );
    } else {
      toast.success(`Added ${quantity} × ${product.name}${label} to cart!`);
    }
  };

  const handleBuyNow = () => {
    if (buyNowLock.current) return;
    const item = buildOrderableItem();
    if (!item) return;

    buyNowLock.current = true;
    setBuyNowItem({ ...item, quantity });
    router.push("/checkout?mode=buy-now");
    // released shortly after, so coming back to this page (bfcache) works again
    setTimeout(() => {
      buyNowLock.current = false;
    }, 2000);
  };

  const card = "rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-5";
  const h2 = "mb-3 text-base font-bold text-foreground sm:text-lg";
  const html =
    "break-words text-sm prose max-w-none [&_div]:w-full! [&_img]:max-w-full [&_img]:h-auto [&_img]:w-full!";
  const ctaBase =
    "hp-press flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-bold text-white shadow-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40";
  const discountLabel = hasDiscount
    ? selectedVariation?.discountType === "PERCENTAGE"
      ? `${selectedVariation.discountValue}% OFF`
      : "Discounted"
    : null;
  const stepBtn =
    "flex h-10 w-10 items-center justify-center text-lg text-text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <>
      <div className="min-w-0 space-y-4">
        {/* title block */}
        <div className="space-y-3">
          {product.brand?.name && (
            <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
              {product.brand.slug ? (
                <Link
                  href={`/brands/${product.brand.slug}`}
                  className="hover:text-primary hover:underline"
                >
                  {product.brand.name}
                </Link>
              ) : (
                product.brand.name
              )}
            </p>
          )}
          <h1 className="wrap-break-words text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-[2rem]">
            {product.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary">
            {ratingSummary && ratingSummary.count > 0 && (
              <a
                href="#reviews"
                className="flex w-fit items-center gap-2 hover:text-primary"
              >
                <StarRating value={ratingSummary.average} size={16} />
                <span>
                  {ratingSummary.average.toFixed(1)} ({ratingSummary.count}{" "}
                  review
                  {ratingSummary.count === 1 ? "" : "s"})
                </span>
              </a>
            )}
          </div>
        </div>

        {/* purchase panel */}
        <div className={`${card} space-y-5`}>
          {unavailable && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
            >
              This product is currently unavailable.
            </p>
          )}

          {!unavailable && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
                ৳ {displayPrice.toLocaleString("en-BD")}
              </p>
              {hasDiscount && (
                <>
                  <p className="text-lg text-text-muted line-through">
                    <span className="sr-only">Original price </span>৳{" "}
                    {originalPrice.toLocaleString("en-BD")}
                  </p>
                  <span className="rounded bg-badge-discount px-2 py-0.5 text-xs font-extrabold text-white">
                    {discountLabel}
                  </span>
                </>
              )}
            </div>
          )}

          {/* availability: icon + text, never colour alone */}
          <p
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              unavailable || stockState === "out"
                ? "bg-red-50 text-red-700"
                : stockState === "in"
                  ? "bg-emerald-50 text-tertiary"
                  : "bg-surface-muted text-text-secondary"
            }`}
          >
            <span aria-hidden="true">
              {unavailable || stockState === "out"
                ? "✕"
                : stockState === "in"
                  ? "✓"
                  : "•"}
            </span>
            {unavailable
              ? "Unavailable"
              : stockState === "in"
                ? "In Stock"
                : stockState === "out"
                  ? "Out of Stock"
                  : "Select options"}
          </p>

          {axes.length > 0 && (
            <VariantPicker
              axes={axes}
              selection={selection}
              onSelect={select}
              isAvailable={isAvailable}
              tone="storefront"
            />
          )}
          {!unavailable && missingAxes.length > 0 && (
            <p className="text-xs text-text-secondary">
              Please select{" "}
              {missingAxes.map((a) => a.name.toLowerCase()).join(", ")} to
              continue.
            </p>
          )}

          {product.sizeChart?.image && (
            <div>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="cursor-pointer text-sm font-semibold text-secondary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                See size chart &gt;
              </button>
              <SizeChartModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                sizeChartImage={product.sizeChart?.image}
              />
            </div>
          )}

          {product.hasWarranty && (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
              <HomeIcon
                name="verified_user"
                className="shrink-0 text-2xl text-tertiary"
              />
              <div className="text-sm leading-tight">
                <p className="font-semibold text-tertiary">
                  {formatWarranty(product.warrantyMonths)}
                </p>
                <p className="text-xs text-text-secondary">
                  Covered against manufacturing defects
                </p>
              </div>
            </div>
          )}

          {selectedVariation && availableStock > 0 && (
            <div>
              <p
                id="qty-label"
                className="mb-2 text-sm font-semibold text-primary"
              >
                Quantity
              </p>
              <div
                role="group"
                aria-labelledby="qty-label"
                className="inline-flex items-center overflow-hidden rounded-lg border border-border-subtle"
              >
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className={stepBtn}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span
                  className="w-12 select-none text-center text-sm font-bold"
                  aria-live="polite"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(availableStock, q + 1))
                  }
                  disabled={quantity >= availableStock}
                  className={stepBtn}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={purchaseBlocked}
              className={`${ctaBase} bg-primary hover:brightness-95`}
            >
              <HomeIcon name="shopping_cart" className="text-lg" /> Add to Cart
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={purchaseBlocked}
              className={`${ctaBase} bg-secondary hover:bg-secondary/90`}
            >
              <HomeIcon name="bolt" className="text-lg" /> Buy Now
            </button>
          </div>
        </div>

        {Array.isArray(product.specifications) &&
          product.specifications.length > 0 && (
            <section className={card} aria-labelledby="specs-heading">
              <h2 id="specs-heading" className={h2}>
                Specifications
              </h2>
              <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm">
                {product.specifications.map((spec: any) => (
                  <div key={spec.id} className="contents">
                    <dt className="text-text-secondary">{spec.name}</dt>
                    <dd className="min-w-0 wrap-break-words font-medium text-foreground">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

        {product.shortDescription && (
          <section className={card} aria-labelledby="desc-heading">
            <h2 id="desc-heading" className={h2}>
              Product Description
            </h2>
            <div className="overflow-x-auto">
              <div
                className={html}
                dangerouslySetInnerHTML={{ __html: product.shortDescription }}
              />
            </div>
          </section>
        )}

        <div className="flex items-center gap-3">
          <ShareButtons share={{ url: shareUrl, slug: product?.slug, title: product?.name }} />
        </div>
      </div>

      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-(--mobile-nav-height) z-40 translate-y-(--mobile-nav-shift) border-t border-border-subtle bg-white/95 px-4 pt-3 pb-[calc(0.75rem+var(--mobile-nav-hidden-inset))] shadow-[0_-2px_10px_rgba(0,0,0,0.06)] backdrop-blur transition-[transform,padding] duration-300 ease-out motion-reduce:transition-none md:bottom-0 md:translate-y-0">
          <div className="mx-auto flex max-w-7xl items-center gap-3">
            {(selectedVariation?.image ||
              product.thumbnail ||
              product.gallery?.[0]) && (
              <Image
                width={48}
                height={48}
                src={
                  selectedVariation?.image ||
                  product.thumbnail ||
                  product.gallery?.[0]
                }
                alt=""
                className="hidden h-12 w-12 rounded-lg border border-border-subtle object-cover sm:block"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {product.name}
              </p>
              <div className="flex items-center gap-2 text-sm">
                {!unavailable && (
                  <span className="font-extrabold text-primary">
                    ৳ {displayPrice.toLocaleString("en-BD")}
                  </span>
                )}
                {/* "Select options" is NOT out of stock: nothing is selected yet. */}
                <span
                  className={
                    unavailable || stockState === "out"
                      ? "font-semibold text-red-700"
                      : stockState === "in"
                        ? "font-semibold text-tertiary"
                        : "text-text-secondary"
                  }
                >
                  {unavailable
                    ? "Unavailable"
                    : stockState === "in"
                      ? "In Stock"
                      : stockState === "out"
                        ? "Out of Stock"
                        : "Select options"}
                </span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Quantity"
              className="hidden items-center rounded-lg border border-border-subtle sm:flex"
            >
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="h-9 w-9 text-lg disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className="w-8 text-center text-sm">{quantity}</span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(availableStock || q, q + 1))
                }
                disabled={availableStock > 0 && quantity >= availableStock}
                className="h-9 w-9 text-lg disabled:opacity-40"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={purchaseBlocked}
              className="hp-press h-10 rounded-lg bg-primary px-4 text-sm font-bold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              Add to Cart
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={purchaseBlocked}
              className="hp-press h-10 rounded-lg bg-secondary px-4 text-sm font-bold text-white hover:bg-secondary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>
        </div>
      )}
    </>
  );
}
