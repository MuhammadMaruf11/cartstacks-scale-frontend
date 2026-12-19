/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { HiX } from "react-icons/hi";
import Image from "next/image";
import toast from "react-hot-toast";
import { useCartStore } from "@/store/cart.store";
import { getProductByIdClient } from "@/services/productService";
import {
  PublicAttributeValue,
  useVariantSelection,
  variantLabel,
} from "@/lib/variantSelection";
import VariantPicker from "./VariantPicker";

// CART VARIANT EDIT FIX (see latest audit, item 1 — HIGH PRIORITY): this
// modal previously only supported a single "size" axis (color-only and
// color+size products had no way to be edited correctly), matched the
// current cart line back to a "selected size" purely by comparing against
// the free-text `item.variant` label, and on save only ever changed that
// label — never the cart line's actual `productVariationId`/price/image/
// weight (see cart.store.ts's updateItemVariation for the full story). The
// customer could edit "Black / M" to display "White / L" while the order
// that got submitted still referenced Black/M's id, price and stock.
//
// This now mirrors QuickViewModal.tsx's variation-resolution exactly:
// every axis the product actually has (color and/or size) must be
// explicitly selected before a real variation is considered resolved, and
// only that real variation object's own data is ever submitted.
interface Variation {
  id: string;
  sku?: string;
  price: number;
  salePrice?: number | null;
  effectivePrice?: number;
  image?: string | null;
  weight?: number | null;
  // DYNAMIC ATTRIBUTE ENGINE: replaces the old color/size fields.
  attributeValues?: PublicAttributeValue[] | null;
  inventory?: { quantity: number } | null;
}

interface VariantModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: any;
}

export default function VariantModal({
  isOpen,
  onClose,
  item,
}: VariantModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        previousFocusRef.current?.focus();
        previousFocusRef.current = null;
      }
      return;
    }

    wasOpenRef.current = true;
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !modalRef.current) return;
      const focusable = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !modalRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !modalRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const { updateItemVariation } = useCartStore();
  const { data: productData, isLoading } = useQuery({
    queryKey: ["product-variant-options", item?.productId],
    queryFn: () => getProductByIdClient(item.productId),
    enabled: isOpen && !!item?.productId,
  });
  const product = productData?.data ?? productData;
  const variations: Variation[] = product?.variations ?? [];

  // Initialise from the cart line's REAL current variation (matched by
  // productVariationId, not by parsing the label) and resolve the selection
  // over whatever variation attributes this product uses.
  const { axes, selection, select, selected: selectedVariation, missingAxes, isAvailable } =
    useVariantSelection<Variation>(variations, isOpen ? item?.productVariationId : undefined);

  if (!isOpen || !item) return null;

  const availableStock = selectedVariation?.inventory?.quantity ?? 0;
  const displayPrice = selectedVariation
    ? Number(
        selectedVariation.effectivePrice ??
          selectedVariation.salePrice ??
          selectedVariation.price,
      )
    : Number(item.price);

  const handleUpdate = () => {
    if (missingAxes.length > 0) {
      toast.error(`Please select ${missingAxes[0].name.toLowerCase()} first!`);
      return;
    }
    if (!selectedVariation) {
      toast.error("This combination isn't available.");
      return;
    }
    if (availableStock <= 0) {
      toast.error("This variant is out of stock!");
      return;
    }

    const oldUniqueId = item.productVariationId || `${item.sku}-${item.variant}`;
    const label = variantLabel(selectedVariation, axes);

    // Every field that identifies/prices this line is replaced together —
    // see cart.store.ts's updateItemVariation for why this matters. The
    // store itself is now authoritative on whether the resulting (possibly
    // merged) quantity fits availableStock (FINAL V1 POLISH PASS, section
    // 4) — checking only `item.quantity > availableStock` here would miss
    // the case where the target variation is already a separate line in
    // the cart.
    const outcome = updateItemVariation(oldUniqueId, {
      productVariationId: selectedVariation.id,
      sku: selectedVariation.sku || product?.sku || product?.id || item.sku,
      variant: label,
      price: displayPrice,
      image: selectedVariation.image || item.image,
      weight: selectedVariation.weight ?? undefined,
      availableStock,
    });

    if (outcome.finalQuantity <= 0) {
      toast.error("This variant isn't available in that quantity.");
      return;
    }
    if (outcome.capped) {
      toast.success(
        `Variant updated to ${label}. Quantity adjusted to ${outcome.finalQuantity} — only ${availableStock} available.`,
      );
    } else {
      toast.success(`Variant updated to ${label}!`);
    }
    onClose();
  };

  return (
      <div className="fixed inset-0 z-10000 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop Overlay */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal Content Box */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-variant-modal-title"
        className="storefront-modal-panel relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-200 motion-reduce:animate-none motion-reduce:transition-none sm:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4">
          <h2 id="cart-variant-modal-title" className="text-xl font-bold text-secondary">Edit Variant</h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close variant options"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <HiX size={20} />
          </button>
        </div>

        {/* Product Details Section */}
        <div className="flex gap-4 border-b border-border-subtle pb-5 pt-2">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-surface-bg border border-border-subtle">
            <Image
              src={selectedVariation?.image || item.image}
              alt={item.name}
              fill
                className="object-contain p-1"
            />
          </div>
          <div className="flex flex-col justify-center">
            <h3 className="text-sm font-semibold text-slate-800 line-clamp-1">
              {item.name}
            </h3>
            <div className="mt-1 flex items-center gap-2">
                <span className="text-lg font-bold text-primary">
                ৳{displayPrice.toLocaleString("en-BD")}
              </span>
            </div>
            {/* STOCK-DISPLAY CONSISTENCY — never the exact number, only
                availability, same rule as everywhere else. */}
            {selectedVariation && (
              <span
                className={`text-xs mt-1 ${availableStock > 0 ? "text-green-600" : "text-red-500"}`}
              >
                {availableStock > 0 ? "In Stock" : "Out of Stock"}
              </span>
            )}
          </div>
        </div>

        {isLoading ? (
          <p className="text-sm text-slate-400 py-5">Loading options...</p>
        ) : axes.length === 0 ? (
          <p className="text-sm text-slate-400 py-5">
            This product has no other variants to switch to.
          </p>
        ) : (
          <div className="py-4">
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

        {/* Action Button */}
        <button
          onClick={handleUpdate}
          disabled={!selectedVariation || availableStock <= 0}
          className="mt-2 w-full rounded-lg bg-primary py-3.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          {!selectedVariation
            ? "Select options"
            : availableStock <= 0
              ? "Out of Stock"
              : "Update Variant"}
        </button>
      </div>
    </div>
  );
}
