/* eslint-disable @typescript-eslint/no-explicit-any */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// A single transient item for the "Buy Now" flow — deliberately separate
// from useCartStore (cart.store.ts). Buy Now must not touch the customer's
// actual cart (adding to it would be an unwanted, unrelated side effect —
// see the "no duplicate cart/order records" requirement), so it gets its
// own tiny store instead. Checkout prefers this item over the cart's items
// whenever one is set (see checkout/_components/index.tsx), and clears
// only this store — never the cart — once the order is placed.
export interface BuyNowItem {
  sku: string;
  name: string;
  price: number;
  image: string;
  variant: string;
  quantity: number;
  productId?: string;
  productVariationId?: string;
  weight?: number;
  // Same stock-snapshot rule as cart.store.ts's CartItem.availableStock —
  // see that field's comment for why this is a point-in-time snapshot, not
  // a live poll, and never the source of truth for order creation.
  availableStock?: number;
}

interface BuyNowStore {
  item: BuyNowItem | null;
  setItem: (item: BuyNowItem) => void;
  // Used by the checkout page's quantity stepper when the customer is in
  // the Buy Now flow (see CheckoutComp) — mirrors cart.store.ts's
  // setQuantity so CartSummary can treat both item sources the same way.
  setQuantity: (quantity: number) => void;
  clear: () => void;
  // CART PRICE REVALIDATION (FINAL V1 POLISH PASS, section 1) — mirrors
  // cart.store.ts's updatePriceAndStock so useCartRevalidation can refresh
  // the Buy Now item the same way it refreshes cart lines.
  updatePriceAndStock: (data: { price: number; availableStock?: number }) => void;
}

export const useBuyNowStore = create<BuyNowStore>()(
  persist(
    (set) => ({
      item: null,
      setItem: (item) => set({ item }),
      // BUY NOW STORE setQuantity() MUST RESPECT STOCK (final polish pass,
      // item 4) — mirrors the identical fix in cart.store.ts's setQuantity:
      // previously only floored to a minimum of 1 with no upper bound.
      setQuantity: (quantity) =>
        set((state) => {
          if (!state.item) return state;
          let next = Math.max(1, Math.floor(quantity));
          if (state.item.availableStock !== undefined) {
            next = Math.min(next, Math.max(1, state.item.availableStock));
          }
          return { item: { ...state.item, quantity: next } };
        }),
      clear: () => set({ item: null }),
      updatePriceAndStock: (data) =>
        set((state) =>
          state.item
            ? {
                item: {
                  ...state.item,
                  price: data.price,
                  availableStock: data.availableStock,
                },
              }
            : state,
        ),
    }),
    {
      // Persisted (like the cart) so navigating from the product page to
      // /checkout — or refreshing the checkout page — doesn't lose the
      // selection. A separate storage key keeps it fully independent of
      // the cart's own persisted state.
      name: "buy-now-storage",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
