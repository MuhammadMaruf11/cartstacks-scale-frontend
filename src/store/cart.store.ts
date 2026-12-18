/* eslint-disable @typescript-eslint/no-explicit-any */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface CartItem {
  sku: string;
  name: string;
  price: number;
  image: string;
  quantity: number;
  variant: string;
  // Real database identifiers -- only present once the product detail page
  // is wired to the live products API. Older/mock-sourced cart items may
  // not have these, in which case checkout can't submit them as a real
  // order.
  productId?: string;
  productVariationId?: string;
  // Variation weight in KG, used to calculate weight-based delivery charges
  // at checkout. Absent items are treated as 0kg (no charge contribution).
  weight?: number;
  // FRONTEND CART STOCK-AWARENESS (see latest audit, item 2) — a snapshot
  // of Inventory.quantity taken at the moment this line was added or its
  // variation was last changed (see QuickViewModal.tsx, ProductRight.tsx,
  // VariantModal.tsx — all already fetch this live at that moment anyway).
  // Used only to cap the Cart Drawer/Checkout stepper's [+] button and show
  // an "Out of stock"/"max available" state — never displayed as the exact
  // number to the customer, and never trusted by the backend, which always
  // re-checks Inventory.quantity for real at order creation. This is
  // deliberately a point-in-time snapshot, not a live poll: stock can still
  // change after it's taken, which is exactly why the backend check remains
  // authoritative — no reservation/locking system is being introduced here.
  availableStock?: number;
}

// CART-ITEM-IDENTITY FIX (see latest audit, Priority 5) -- every cart
// operation (merge-on-add, increase/decrease/set quantity, remove) needs to
// agree on what makes two cart lines "the same variation," and this used to
// be computed ad hoc as `${sku}-${variant}` in three different places (this
// file, CartDrawer.tsx, and CartSummary.tsx) -- a plain string comparison
// that's only as reliable as `variant`'s human-readable label text (e.g.
// two variations that both happen to render as "Default" would collide)
// and `sku` falling back to the *product*-level id/sku when a variation has
// no SKU of its own. `productVariationId` is the actual database identity
// for a variation and is preferred whenever present; the sku+variant
// string remains the fallback for older/mock cart items that predate the
// product detail page being wired to the live API (see the field comment
// above). Exported so every place that needs to identify a cart line uses
// this same function instead of recomputing the same logic slightly
// differently.
export function getCartItemKey(item: {
  productVariationId?: string;
  sku: string;
  variant: string;
}): string {
  return item.productVariationId || `${item.sku}-${item.variant}`;
}

// Outcome returned by addItem()/updateItemVariation() so the calling UI can
// tell the customer their requested quantity was capped (see FINAL V1
// POLISH PASS, section 3 & 4) instead of the cap silently happening inside
// the store with no feedback.
export interface CartStockCapOutcome {
  /** true if the requested quantity had to be reduced to fit availableStock */
  capped: boolean;
  /** the quantity actually added/merged in this operation (0 if none) */
  addedQuantity: number;
  /** the line's final quantity after this operation */
  finalQuantity: number;
}

interface CartStore {
  items: CartItem[];
  addItem: (
    item: Omit<CartItem, "quantity">,
    quantity?: number,
  ) => CartStockCapOutcome;
  // CART VARIANT EDIT FIX (see latest audit, item 1) — replaces every
  // variation-identifying field on a cart line at once (see the action's
  // own comment below for why this must never be just the label).
  updateItemVariation: (
    oldUniqueId: string,
    newVariationData: {
      productVariationId: string;
      sku: string;
      variant: string;
      price: number;
      image: string;
      weight?: number;
      availableStock?: number;
    },
  ) => CartStockCapOutcome;
  increaseQuantity: (uniqueId: string) => void;
  decreaseQuantity: (uniqueId: string) => void;
  // Sets quantity to an exact value (used by the checkout page's [-] qty
  // [+] stepper -- see CartSummary.tsx) rather than nudging it by 1 like
  // increase/decreaseQuantity, which only fit the cart drawer's use case.
  setQuantity: (uniqueId: string, quantity: number) => void;
  removeItem: (uniqueId: string) => void;
  clearCart: () => void;
  // CART PRICE/STOCK REVALIDATION (FINAL V1 POLISH PASS, section 1 & 5) —
  // refreshes a line's price/availableStock snapshot in place (e.g. after
  // re-fetching the product on cart/checkout load) without touching which
  // variation the line points at. Never changes quantity.
  updatePriceAndStock: (
    uniqueId: string,
    data: { price: number; availableStock?: number },
  ) => void;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      items: [],

      // CART-QUANTITY-PRESERVATION FIX (see audit report, "Cart Quantity"
      // section): this used to ignore whatever quantity the caller actually
      // wanted -- a brand new item was always inserted with `quantity: 1`,
      // and an item that already existed in the cart was incremented by a
      // flat `+ 1` regardless of how many more the customer had just
      // selected on the product page. `quantity` here defaults to 1 so the
      // quick "+1" add-to-cart buttons elsewhere keep working unchanged.
      // CART STOCK CORRECTNESS FIX (FINAL V1 POLISH PASS, section 3.1) —
      // this used to add `quantity` on top of whatever was already in the
      // cart with no regard for `availableStock` at all: availableStock=5,
      // 4 already in cart, user adds 3 more silently produced quantity=7.
      // This is the single choke point every "add to cart" call goes
      // through (ProductRight, QuickViewModal — see their buildOrderableItem
      // helpers), so the cap is enforced here once rather than trusting
      // each caller's own local check to catch the merge-with-existing-line
      // case. The backend order-creation check remains the final authority
      // regardless — this is only about not letting the cart UI itself
      // silently exceed a stock figure it already knows about.
      addItem: (item, quantity = 1) => {
        let outcome: CartStockCapOutcome = {
          capped: false,
          addedQuantity: quantity,
          finalQuantity: quantity,
        };
        set((state) => {
          const uniqueId = getCartItemKey(item);
          const existingItem = state.items.find(
            (i) => getCartItemKey(i) === uniqueId,
          );
          const currentQty = existingItem?.quantity ?? 0;
          const cap = item.availableStock;

          let addQty = quantity;
          if (cap !== undefined) {
            const headroom = Math.max(0, cap - currentQty);
            if (quantity > headroom) {
              addQty = headroom;
            }
          }
          outcome = {
            capped: addQty < quantity,
            addedQuantity: Math.max(0, addQty),
            finalQuantity: currentQty + Math.max(0, addQty),
          };

          if (addQty <= 0) {
            // Nothing can be added (already at/above known stock) — leave
            // the cart untouched rather than creating a zero-quantity or
            // over-limit line.
            return state;
          }

          if (existingItem) {
            return {
              items: state.items.map((i) =>
                getCartItemKey(i) === uniqueId
                  ? {
                      ...i,
                      quantity: i.quantity + addQty,
                      // Freshen the stock snapshot too, since this is the
                      // most recent figure the UI fetched.
                      availableStock: cap ?? i.availableStock,
                    }
                  : i,
              ),
            };
          }

          return {
            items: [...state.items, { ...item, quantity: addQty }],
          };
        });
        return outcome;
      },
      // CART VARIANT EDIT FIX (see latest audit, item 1 — HIGH PRIORITY):
      // this used to be `updateVariant(oldUniqueId, newVariant: string)` and
      // only ever changed the displayed `variant` text label — the cart
      // line's `productVariationId`, `sku`, `price`, `image`, and `weight`
      // all stayed pointed at the ORIGINAL variation. The customer could
      // edit "Black / M" to show "White / L" in the cart UI while the order
      // that actually got submitted still referenced Black/M's id, price,
      // and stock. `newVariationData` here must be the actual resolved
      // variation's real data (see VariantModal.tsx, which now looks this
      // up the same way QuickViewModal/ProductRight.tsx do — by matching
      // every axis the product has to a real variation object — before
      // ever calling this), so every field that identifies the line is
      // replaced together, never just the label.
      // CART VARIANT EDIT MERGE STOCK FIX (FINAL V1 POLISH PASS, section 4)
      // — previously only the caller (VariantModal) checked
      // `editedLine.quantity > availableStock`, which is correct in
      // isolation but wrong the moment the target variation is *already*
      // a separate line in the cart: existing target qty 4 + edited line
      // qty 3, stock 5, used to merge into quantity 7. The merge itself
      // must be the thing that's capped, so that check has to live here,
      // not in the modal.
      updateItemVariation: (
        oldUniqueId: string,
        newVariationData: {
          productVariationId: string;
          sku: string;
          variant: string;
          price: number;
          image: string;
          weight?: number;
          availableStock?: number;
        },
      ) => {
        let outcome: CartStockCapOutcome = {
          capped: false,
          addedQuantity: 0,
          finalQuantity: 0,
        };
        set((state) => {
          const itemToUpdate = state.items.find(
            (i) => getCartItemKey(i) === oldUniqueId,
          );
          if (!itemToUpdate) return state;

          const updatedItem = { ...itemToUpdate, ...newVariationData };
          const newUniqueId = getCartItemKey(updatedItem);
          const cap = newVariationData.availableStock;

          // Same "merge into the existing line rather than create a
          // conflicting duplicate" rule addItem() already follows — if the
          // variation being switched to is already a separate cart line,
          // combine quantities into that line and drop the old one.
          if (newUniqueId !== oldUniqueId) {
            const existingItem = state.items.find(
              (i) => getCartItemKey(i) === newUniqueId,
            );
            if (existingItem) {
              const requestedTotal = existingItem.quantity + itemToUpdate.quantity;
              const mergedQty =
                cap !== undefined ? Math.min(requestedTotal, cap) : requestedTotal;
              outcome = {
                capped: mergedQty < requestedTotal,
                addedQuantity: Math.max(0, mergedQty - existingItem.quantity),
                finalQuantity: mergedQty,
              };
              return {
                items: state.items
                  .map((i) =>
                    getCartItemKey(i) === newUniqueId
                      ? { ...i, quantity: mergedQty, availableStock: cap ?? i.availableStock }
                      : i,
                  )
                  .filter((i) => getCartItemKey(i) !== oldUniqueId),
              };
            }
          }

          // Not merging into a different existing line — still cap the
          // line's own quantity against the (possibly lower) stock of the
          // variation it's now pointing at.
          const finalQty =
            cap !== undefined
              ? Math.min(itemToUpdate.quantity, cap)
              : itemToUpdate.quantity;
          outcome = {
            capped: finalQty < itemToUpdate.quantity,
            addedQuantity: 0,
            finalQuantity: finalQty,
          };

          return {
            items: state.items.map((i) =>
              getCartItemKey(i) === oldUniqueId
                ? { ...updatedItem, quantity: finalQty }
                : i,
            ),
          };
        });
        return outcome;
      },

      // CART STORE increaseQuantity() MUST RESPECT STOCK (final polish
      // pass, item 2) — this previously incremented unconditionally; the
      // cart drawer's [+] button being disabled at the stock limit was the
      // only thing stopping it, which isn't a store-level invariant (any
      // other caller of this action bypasses that UI-only guard entirely).
      // Caps at the line's known availableStock, same as addItem()'s cap
      // elsewhere in this store; when availableStock is unknown (undefined)
      // the increment proceeds exactly as before.
      increaseQuantity: (uniqueId) =>
        set((state) => ({
          items: state.items.map((i) => {
            if (getCartItemKey(i) !== uniqueId) return i;
            const nextQty = i.quantity + 1;
            if (i.availableStock !== undefined && nextQty > i.availableStock) {
              return i;
            }
            return { ...i, quantity: nextQty };
          }),
        })),

      decreaseQuantity: (uniqueId) =>
        set((state) => ({
          items: state.items.map((i) =>
            getCartItemKey(i) === uniqueId && i.quantity > 1
              ? { ...i, quantity: i.quantity - 1 }
              : i,
          ),
        })),

      // Used by the checkout page's quantity stepper -- clamps to a
      // minimum of 1 (removing an item is a separate, explicit action)
      // rather than silently ignoring an invalid value.
      // CART STORE setQuantity() MUST RESPECT STOCK (final polish pass,
      // item 3) — this previously only floored to a minimum of 1 with no
      // upper bound at all, so a direct setQuantity() call (e.g. from a
      // quantity input field, unlike increase/decreaseQuantity's single-
      // step nudge) could set an arbitrary quantity above known stock.
      setQuantity: (uniqueId, quantity) =>
        set((state) => ({
          items: state.items.map((i) => {
            if (getCartItemKey(i) !== uniqueId) return i;
            let next = Math.max(1, Math.floor(quantity));
            if (i.availableStock !== undefined) {
              next = Math.min(next, Math.max(1, i.availableStock));
            }
            return { ...i, quantity: next };
          }),
        })),

      removeItem: (uniqueId) =>
        set((state) => ({
          items: state.items.filter((i) => getCartItemKey(i) !== uniqueId),
        })),

      clearCart: () => set({ items: [] }),

      // CART PRICE REVALIDATION (FINAL V1 POLISH PASS, section 1) — called
      // by useCartRevalidation on cart/checkout load after re-fetching the
      // product's current effective price/stock, so a stale localStorage
      // price is never presented indefinitely. Only touches price/
      // availableStock — quantity and variation identity are untouched, and
      // this is display-only bookkeeping: the backend still independently
      // re-validates price/stock at order creation (resolveEffectivePrice).
      updatePriceAndStock: (uniqueId, data) =>
        set((state) => ({
          items: state.items.map((i) =>
            getCartItemKey(i) === uniqueId
              ? { ...i, price: data.price, availableStock: data.availableStock }
              : i,
          ),
        })),
    }),
    {
      name: "cart-storage",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
