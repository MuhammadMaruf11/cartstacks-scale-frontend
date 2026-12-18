"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useCartStore } from "@/store/cart.store";
import { getProductByIdClient } from "@/services/productService";
import { trackProductAddToCart } from "@/lib/productEventTracker";
import { addVariationToCart, cardPurchaseState, decidePurchase, type CardPurchaseHint } from "@/lib/productPurchase";

// MINI PHASE 06 - the purchase button of a product card (shared by ProductsCard and the Home LiveProductTile, so there is ONE behaviour).
//   2+ variations -> the existing QuickViewModal (customer picks the variation there)
//   1 variation   -> added straight to the cart (quantity 1)
//   none          -> "Unavailable" (the order API cannot take a product without a variation)
// When the card's list data already says "2+ variations" Quick View opens at once. Otherwise the click asks the SAME public product
// endpoint Quick View / Product Details use (live price + stock, not the cached list row), then decides - so a list that is slightly
// stale can never add the wrong thing, and if the product turned out to need a choice after all, Quick View opens instead.
export function useProductCardPurchase(product: { id?: string } & CardPurchaseHint) {
  const qc = useQueryClient();
  const { addItem } = useCartStore();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // blocks a double tap before React re-renders (no double add)

  const state = cardPurchaseState(product, !!product.id);

  const onPurchase = useCallback(async () => {
    const id = product.id;
    if (!id || state.disabled || busyRef.current) return;
    if (state.opensQuickView) {
      setQuickViewOpen(true);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const res: any = await qc.fetchQuery({
        queryKey: ["quick-view-product", id],
        queryFn: () => getProductByIdClient(id),
        staleTime: 0, // always the live price / stock for a direct add
      });
      const full = res?.data ?? res;
      const decision = decidePurchase(full?.variations);
      switch (decision.kind) {
        case "quick-view":
          setQuickViewOpen(true);
          break;
        case "direct-add": {
          const result = addVariationToCart(addItem as any, full, decision.variation, 1);
          if (result.status === "added" || result.status === "capped") {
            toast.success(result.message);
            // MINI PHASE 14B - only a successful add is reported (never rejected / maxed ones).
            trackProductAddToCart(full?.id ?? id, decision.variation?.id);
          } else toast.error(result.message);
          break;
        }
        case "out-of-stock":
          toast.error("This item is currently out of stock.");
          break;
        default:
          toast.error("This product is currently unavailable.");
      }
    } catch (e: any) {
      toast.error(e?.response?.status === 404 ? "This product is currently unavailable." : "We couldn't add this item. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [product.id, state.disabled, state.opensQuickView, qc, addItem]);

  return {
    label: busy ? "Adding…" : state.label,
    disabled: state.disabled || busy,
    busy,
    onPurchase,
    quickViewOpen,
    openQuickView: () => setQuickViewOpen(true),
    closeQuickView: () => setQuickViewOpen(false),
  };
}
