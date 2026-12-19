/* eslint-disable react-hooks/set-state-in-effect */
"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { HiX } from "react-icons/hi";
import toast from "react-hot-toast";
import { useCartStore } from "@/store/cart.store";
import { useBuyNowStore } from "@/store/buyNow.store";
import { getProductByIdClient } from "@/services/productService";
import {
  PublicAttributeValue,
  useVariantSelection,
  variantLabel as buildVariantLabel,
} from "@/lib/variantSelection";
import VariantPicker from "./VariantPicker";
import { addVariationToCart } from "@/lib/productPurchase";
import { trackProductAddToCart } from "@/lib/productEventTracker";

// PRODUCT CARD → QUICK VIEW (see latest audit, Priority 4/5/10/11) — the
// public Product Card previously had a direct "Add to Cart" button
// (the old AddToCartButton.tsx, since removed) that added the product's
// *default* variation with
// no variant/quantity selection at all — for any product with real
// color/size options, that silently added the wrong one. This modal
// replaces that: it fetches the SAME public product detail endpoint the
// Product Details page uses (ProductsService.findOnePublic —
// resolveEffectivePrice() + Inventory.quantity, not a second calculation),
// mirrors that page's variant-matching logic, and only enables Add to Cart
// once every axis the product actually has has been explicitly selected.
interface Variation {
  id: string;
  sku?: string;
  price: number;
  salePrice?: number | null;
  effectivePrice?: number;
  image?: string | null;
  // DYNAMIC ATTRIBUTE ENGINE: replaces the old color/size fields.
  attributeValues?: PublicAttributeValue[] | null;
  weight?: number | null;
  inventory?: { quantity: number } | null;
}

export default function QuickViewModal({
  productId,
  onClose,
}: {
  productId: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Top-level overlay behaviour: lock page scroll while open (restored on
  // unmount — close button, backdrop, Escape or parent unmount) and close on
  // Escape. The modal itself is portalled to <body> below.
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();
    return () => {
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, []);

  const { addItem } = useCartStore();
  const { setItem: setBuyNowItem } = useBuyNowStore();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["quick-view-product", productId],
    queryFn: () => getProductByIdClient(productId),
    enabled: !!productId,
    // a 404 means the product is no longer public — retrying can't help
    retry: (count, err) => (err as any)?.response?.status !== 404 && count < 1,
  });
  const product = data?.data ?? data;
  const variations: Variation[] = product?.variations ?? [];

  // A variation only "counts" as selected once EVERY variation attribute the
  // product has was chosen — this stops Quick View from silently adding an
  // arbitrary variation for a product that requires a pick.
  const { axes, selection, select, selected: selectedVariation, missingAxes, isAvailable } =
    useVariantSelection<Variation>(variations);

  useEffect(() => {
    setQuantity(1);
  }, [selectedVariation?.id]);

  if (!productId) return null;

  const availableStock = selectedVariation?.inventory?.quantity ?? 0;
  const displayPrice = selectedVariation
    ? Number(selectedVariation.effectivePrice ?? selectedVariation.salePrice ?? selectedVariation.price)
    : undefined;
  const regularPrice = selectedVariation ? Number(selectedVariation.price) : undefined;

  const handleAddToCart = () => {
    if (missingAxes.length > 0) {
      toast.error(`Please select ${missingAxes[0].name.toLowerCase()} first!`);
      return;
    }
    if (!selectedVariation) {
      toast.error("This combination isn't available.");
      return;
    }
    if (availableStock <= 0) {
      toast.error("This item is currently out of stock.");
      return;
    }
    if (quantity > availableStock) {
      toast.error("Selected quantity is not available right now.");
      return;
    }

    const variantLabel = buildVariantLabel(selectedVariation, axes);

    // MINI PHASE 06: the cart line is now built by the SHARED helper (lib/productPurchase.ts) that the product-card direct Add to Cart
    // uses too - field-for-field what this function and ProductRight.tsx's buildOrderableItem() built before (same `sku` construction,
    // real productVariationId), so the same variation added from the card, Quick View or the Product Details page is ONE cart line
    // (cart.store.ts keys lines by productVariationId). The store still merges with an existing line and caps against
    // availableStock; the order API re-validates everything at checkout.
    const result = addVariationToCart(addItem as any, product, selectedVariation as any, quantity, variantLabel);
    if (result.status === "rejected" || result.status === "maxed") {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    // MINI PHASE 14B - add-to-cart analytics, only after the store really accepted the add (added / capped).
    trackProductAddToCart(product?.id, selectedVariation?.id);
    onClose();
  };

  // QUICK VIEW / BUY NOW (Product & Catalog phase, section C8) — the
  // modal previously only had Add to Cart; this extends it (rather than
  // building a second product-preview surface) with the same quick-
  // purchase flow the full product detail page already has (see
  // ProductRight.tsx's handleBuyNow): set the Buy Now store item, then
  // route to the existing checkout in buy-now mode. Reuses every
  // validation check handleAddToCart above already performs (size/color
  // selected, variation resolvable, in stock, quantity within stock) — a
  // Buy Now click is exactly as guarded as an Add to Cart click here, just
  // routed differently afterward.
  const handleBuyNow = () => {
    if (missingAxes.length > 0) {
      toast.error(`Please select ${missingAxes[0].name.toLowerCase()} first!`);
      return;
    }
    if (!selectedVariation) {
      toast.error("This combination isn't available.");
      return;
    }
    if (availableStock <= 0) {
      toast.error("This item is currently out of stock.");
      return;
    }
    if (quantity > availableStock) {
      toast.error("Selected quantity is not available right now.");
      return;
    }

    const variantLabel = buildVariantLabel(selectedVariation, axes);

    setBuyNowItem({
      sku: selectedVariation.sku || product.sku || product.id,
      productId: product.id,
      productVariationId: selectedVariation.id,
      name: product.name,
      price: displayPrice ?? 0,
      image:
        selectedVariation.image ||
        product.thumbnail ||
        product.gallery?.[0] ||
        "",
      variant: variantLabel,
      weight: selectedVariation.weight ?? undefined,
      availableStock,
      quantity,
    } as any);
    // Same mode query param the product detail page's Buy Now uses — the
    // checkout page determines its mode from this, not from whether a Buy
    // Now item happens to exist in storage (see ProductRight.tsx's own
    // comment on this exact point).
    router.push("/checkout?mode=buy-now");
    onClose();
  };

  if (typeof document === "undefined") return null;
  const portalRoot = document.querySelector<HTMLElement>("[data-storefront-theme]") ?? document.body;
  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Quick view"
      className="fixed inset-0 z-10000 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="storefront-modal-panel relative max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white p-4 shadow-2xl motion-reduce:transition-none sm:p-6">
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-4 sm:top-4"
          aria-label="Close quick view"
        >
          <HiX size={20} />
        </button>

        {isLoading ? (
          <p className="py-12 text-center text-slate-400">Loading…</p>
        ) : isError || !product ? (
          // Previously a failed/404 fetch left "Loading…" on screen forever.
          <div role="alert" className="py-12 text-center">
            <p className="text-slate-700">
              {(error as any)?.response?.status === 404
                ? "This product is currently unavailable."
                : "We couldn't load this product."}
            </p>
            {(error as any)?.response?.status !== 404 && (
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-3 rounded border px-4 py-1.5 text-sm hover:border-secondary"
              >
                Try again
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex gap-4 border-b border-border-subtle pb-5 pt-2">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-bg border border-border-subtle">
                <Image
                  src={selectedVariation?.image || product.thumbnail || "/images/placeholder.avif"}
                  alt={product.name}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="flex flex-col justify-center">
                <Link href={`/products/${product.slug}`} className="text-base font-semibold hover:text-primary">
                  {product.name}
                </Link>
                {displayPrice !== undefined && (
                  <div className="mt-1 flex items-center gap-2">
                  <span className="text-lg font-bold">৳{displayPrice.toLocaleString("en-BD")}</span>
                    {regularPrice !== undefined && regularPrice > displayPrice && (
                      <span className="text-sm text-slate-400 line-through">৳{regularPrice.toLocaleString("en-BD")}</span>
                    )}
                  </div>
                )}
                {/* STOCK-DISPLAY CONSISTENCY (see audit report) — same rule
                    as everywhere else: never the exact number, only
                    availability. */}
                {selectedVariation && (
                  <span className={`text-xs mt-1 ${availableStock > 0 ? "text-green-600" : "text-red-500"}`}>
                    {availableStock > 0 ? "In Stock" : "Out of Stock"}
                  </span>
                )}
              </div>
            </div>

            {axes.length > 0 && (
              <div className="py-4 border-b border-border-subtle">
                <VariantPicker
                  axes={axes}
                  selection={selection}
                  onSelect={select}
                  isAvailable={isAvailable}
                  compact
                  tone="storefront"
                />
              </div>
            )}

            {/* every option chosen but no such variation exists: say so instead of leaving "Select options" on screen */}
            {axes.length > 0 && missingAxes.length === 0 && !selectedVariation && (
              <p role="alert" className="py-3 text-sm text-red-600">
                This combination isn&apos;t available. Please choose a different option.
              </p>
            )}

            {selectedVariation && availableStock > 0 && (
              <div className="py-4">
                <p id="quick-view-quantity-label" className="mb-2 text-sm font-medium text-slate-700">Quantity</p>
                <div role="group" aria-labelledby="quick-view-quantity-label" className="inline-flex items-center rounded-lg border border-border-subtle">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="flex h-10 w-10 items-center justify-center text-lg focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="w-10 text-center">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                    disabled={quantity >= availableStock}
                    aria-label="Increase quantity"
                    className="flex h-10 w-10 items-center justify-center text-lg focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-2">
              <button
                onClick={handleAddToCart}
                disabled={!selectedVariation || availableStock <= 0}
                className="flex-1 rounded-xl bg-primary py-3.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                {variations.length === 0 || (axes.length === 0 && variations.length > 1)
                  ? "Unavailable"
                  : !selectedVariation
                    ? missingAxes.length === 0
                      ? "Combination unavailable"
                      : "Select options"
                    : availableStock <= 0
                      ? "Out of Stock"
                      : "Add to Cart"}
              </button>
              {/* QUICK VIEW / BUY NOW (section C8) */}
              <button
                onClick={handleBuyNow}
                disabled={!selectedVariation || availableStock <= 0}
                className="flex-1 rounded-xl border-2 border-secondary py-3.5 font-semibold text-secondary transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:cursor-not-allowed disabled:opacity-40"
              >
                Buy Now
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    portalRoot,
  );
}
