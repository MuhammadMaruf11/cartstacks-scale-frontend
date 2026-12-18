/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getProductByIdClient } from "@/services/productService";
import { useCartStore, getCartItemKey } from "@/store/cart.store";
import { useBuyNowStore } from "@/store/buyNow.store";

// CART PRICE REVALIDATION (FINAL V1 POLISH PASS, section 1) + CHECKOUT
// LIVE STOCK VALIDATION (section 5).
//
// The frontend cart persists price/availableStock in localStorage
// (cart.store.ts), which can go stale the moment a sale/campaign/flash
// sale/plain price edit or a stock change happens after the line was added.
// This hook re-fetches each cart/buy-now line's product via the existing
// public product endpoint (the same lightweight projection the storefront
// already uses — see productService.getProductByIdClient) and writes the
// current effective price/stock back into the relevant store via
// updatePriceAndStock, so the UI never keeps showing/relying on a stale
// number indefinitely.
//
// This intentionally does NOT introduce a new pricing system, real-time
// subscriptions, or a reservation system: it is a plain fetch on
// cart/checkout load (and, via revalidate(), right before final order
// submission), matching the "normal fetch/revalidation... is sufficient"
// instruction. resolveEffectivePrice() on the backend remains the actual
// source of truth and is re-checked independently at order creation
// regardless of what this hook does.

export interface RevalidatableCartLine {
  productId?: string;
  productVariationId?: string;
  sku: string;
  variant: string;
  price: number;
  quantity: number;
  availableStock?: number;
}

export interface PriceChangeNotice {
  name: string;
  oldPrice: number;
  newPrice: number;
}

export interface StockIssue {
  name: string;
  uniqueId: string;
  availableStock: number;
  requestedQuantity: number;
}

export function useCartRevalidation(
  items: RevalidatableCartLine[],
  isBuyNow: boolean,
) {
  const updateCartPriceAndStock = useCartStore((s) => s.updatePriceAndStock);
  const updateBuyNowPriceAndStock = useBuyNowStore((s) => s.updatePriceAndStock);
  const [isRevalidating, setIsRevalidating] = useState(false);
  const [priceChanges, setPriceChanges] = useState<PriceChangeNotice[]>([]);
  // REVALIDATION NETWORK FAILURE (final polish pass, item 8) — previously
  // a failed per-product fetch was swallowed entirely (falls through to
  // `[pid, null]` below and that item is just skipped), with no way for a
  // caller to tell "verified, nothing changed" apart from "couldn't verify
  // at all". Minimal, non-blocking signal only: still never blocks
  // checkout and never invents/guesses a price or stock figure — the
  // backend remains the authoritative check at order creation regardless
  // (see orders.service.ts's own stock validation) — this just lets a
  // caller avoid presenting a network failure as a clean bill of health.
  const [hasRevalidationError, setHasRevalidationError] = useState(false);

  // Kept in a ref so revalidate() always sees the latest items/mode without
  // needing to be re-created (and re-triggering the mount effect) on every
  // store update it itself causes.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const isBuyNowRef = useRef(isBuyNow);
  isBuyNowRef.current = isBuyNow;

  const revalidate = useCallback(async (): Promise<StockIssue[]> => {
    const currentItems = itemsRef.current;
    const buyNow = isBuyNowRef.current;
    if (currentItems.length === 0) return [];

    setIsRevalidating(true);
    const changes: PriceChangeNotice[] = [];
    const stockIssues: StockIssue[] = [];
    let anyFetchFailed = false;

    try {
      const uniqueProductIds = Array.from(
        new Set(currentItems.map((i) => i.productId).filter(Boolean)),
      ) as string[];

      const productEntries = await Promise.all(
        uniqueProductIds.map(async (pid) => {
          try {
            const product = await getProductByIdClient(pid);
            return [pid, product] as const;
          } catch {
            // Network hiccup or the product no longer exists — leave this
            // line's existing snapshot untouched; the backend remains the
            // final authority at order creation either way. Recorded (see
            // hasRevalidationError above) so a caller can at least know
            // this pass didn't fully verify, rather than treating an empty
            // stockIssues result as confirmation everything is fine.
            anyFetchFailed = true;
            return [pid, null] as const;
          }
        }),
      );
      const productById = new Map(productEntries);

      for (const item of currentItems) {
        if (!item.productId) continue;
        const product = productById.get(item.productId);
        if (!product) continue;

        const variations: any[] = product.variations ?? [];
        const variation =
          variations.find((v) => v.id === item.productVariationId) ??
          (variations.length === 1 ? variations[0] : undefined);
        if (!variation) continue;

        const currentStock = variation.inventory?.quantity ?? 0;
        const currentPrice = Number(
          variation.effectivePrice ?? variation.salePrice ?? variation.price,
        );
        const uniqueId = item.productVariationId || `${item.sku}-${item.variant}`;

        if (
          currentPrice !== item.price ||
          currentStock !== item.availableStock
        ) {
          if (currentPrice !== item.price) {
            changes.push({
              name: product.name,
              oldPrice: item.price,
              newPrice: currentPrice,
            });
          }
          if (buyNow) {
            updateBuyNowPriceAndStock({
              price: currentPrice,
              availableStock: currentStock,
            });
          } else {
            updateCartPriceAndStock(uniqueId, {
              price: currentPrice,
              availableStock: currentStock,
            });
          }
        }

        if (currentStock <= 0 || item.quantity > currentStock) {
          stockIssues.push({
            name: product.name,
            uniqueId,
            availableStock: currentStock,
            requestedQuantity: item.quantity,
          });
        }
      }
    } finally {
      setPriceChanges(changes);
      setHasRevalidationError(anyFetchFailed);
      setIsRevalidating(false);
    }

    return stockIssues;
  }, [updateCartPriceAndStock, updateBuyNowPriceAndStock]);

  // Revalidate once whenever the set of lines being checked out changes
  // (cart/checkout load), not on every render.
  const itemsKey = items
    .map((i) => `${i.productId ?? ""}:${i.productVariationId ?? i.sku + i.variant}`)
    .join(",");
  useEffect(() => {
    if (itemsKey) {
      revalidate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, isBuyNow]);

  return { isRevalidating, priceChanges, hasRevalidationError, revalidate };
}
