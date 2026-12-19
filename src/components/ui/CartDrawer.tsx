/* eslint-disable react-hooks/refs */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCartStore, getCartItemKey } from "@/store/cart.store";
import { HiX, HiPlus, HiMinus, HiChevronDown } from "react-icons/hi";
import Image from "next/image";
import Link from "next/link";
import { HiArrowLongRight } from "react-icons/hi2";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import VariantModal from "./VariantModal";
import { useCartRevalidation } from "@/hooks/useCartRevalidation";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { trackRemoveFromCartEvent } from "@/lib/storefrontEvents";

const subscribeClientReady = () => () => {};
const getClientReadySnapshot = () => true;
const getServerReadySnapshot = () => false;

export default function CartDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<any>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const isVariantModalOpenRef = useRef(isVariantModalOpen);
  const clientReady = useSyncExternalStore(
    subscribeClientReady,
    getClientReadySnapshot,
    getServerReadySnapshot,
  );
  onCloseRef.current = onClose;
  isVariantModalOpenRef.current = isVariantModalOpen;
  const {
    items: storedItems,
    decreaseQuantity,
    removeItem,
    increaseQuantity,
  } = useCartStore();
  // Zustand persist reads localStorage in the browser, which is unavailable
  // to the server. Keep cart markup identical through hydration, then show
  // the persisted cart on the first client update.
  const items = clientReady ? storedItems : [];

  // CART PRICE REVALIDATION (FINAL V1 POLISH PASS, section 1) — refreshes
  // price/availableStock whenever the drawer is opened, so a sale/campaign/
  // flash-sale/price change that happened after items were added isn't
  // shown indefinitely. Only runs while the drawer is actually open.
  const revalidatableItems = isOpen ? items : [];
  useCartRevalidation(revalidatableItems, false);

  const total = items.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );

  // CART-ITEM-IDENTITY FIX (see latest audit, Priority 5) — uses the
  // shared getCartItemKey() from the store (prefers productVariationId)
  // instead of a locally duplicated `${sku}-${variant}` computation that
  // could silently drift out of sync with the store's own logic.

  // ড্রয়ার কম্পোনেন্টের ভেতরে:
  // Shared ref-counted scroll lock (also used by Quick View).
  useBodyScrollLock(isOpen);

  // Keep keyboard focus inside the modal while it is open, and return focus
  // to whichever cart control opened it after closing.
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
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (isVariantModalOpenRef.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.closest('[inert], [aria-hidden="true"]'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        e.shiftKey &&
        (document.activeElement === first ||
          !drawerRef.current.contains(document.activeElement))
      ) {
        e.preventDefault();
        last.focus();
      } else if (
        !e.shiftKey &&
        (document.activeElement === last ||
          !drawerRef.current.contains(document.activeElement))
      ) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  return (
    <div
      className={`fixed inset-0 z-9999 transition-opacity duration-300 ${
        isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      aria-hidden={!isOpen}
      // `inert` keeps the closed drawer's buttons/links out of the tab order.
      {...(!isOpen ? { inert: true } : {})}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Drawer */}
      <div
        ref={drawerRef}
        className={`storefront-cart-drawer-panel absolute right-0 top-0 h-full w-full max-w-md border-l border-border-subtle bg-white shadow-2xl transition-transform duration-300 motion-reduce:transition-none ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="storefront-cart-drawer-surface sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-white/95 px-5 py-4 backdrop-blur">
          <h2 className="text-lg font-bold tracking-tight text-secondary">
            Your Cart ({items.length} {items.length === 1 ? "item" : "items"})
          </h2>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-700 transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <HiX className="text-2xl" />
          </button>
        </div>

        {/* Products */}
        <div className="h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] overflow-y-auto px-4 pb-24 pt-2">
          {items.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-bg px-6 text-center text-sm text-slate-500">
              Your cart is empty
            </div>
          ) : (
            items.map((item, idx) => {
              const uniqueId = getCartItemKey(item);
              // FRONTEND CART STOCK-AWARENESS (see latest audit, item 2) —
              // caps the [+] button at the stock snapshot taken when this
              // line was added/edited (see cart.store.ts's
              // CartItem.availableStock). `undefined` (older cart items
              // added before this existed) means "unknown," not
              // "unlimited" — the button still works, it just can't cap
              // client-side; the backend remains the real check either way.
              const atStockLimit =
                item.availableStock !== undefined &&
                item.quantity >= item.availableStock;
              const isOverstock =
                item.availableStock !== undefined &&
                item.quantity > item.availableStock;
              return (
                <div
                  key={idx}
                  className="relative flex gap-3 border-b border-border-subtle py-5 sm:gap-4 sm:py-6"
                >
                  {/* Remove Product */}
                  <button
                    type="button"
                    onClick={() => {
                      // PHASE 04 - a visitor-initiated removal (system removals via the store are not reported).
                      trackRemoveFromCartEvent(
                        item.productId,
                        item.productVariationId,
                        item.quantity,
                      );
                      removeItem(uniqueId);
                    }}
                    aria-label={`Remove ${item.name} from cart`}
                    className="absolute right-0 top-4 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 transition hover:bg-surface-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <HiX size={22} />
                  </button>

                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-white">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      className="object-contain p-1"
                    />
                  </div>

                  <div className="flex-1 pr-12">
                    <h3 className="break-words pr-1 text-sm font-semibold leading-snug text-foreground">
                      {item.name}
                    </h3>

                    {/* ভ্যারিয়েন্ট প্রদর্শন ও ড্রপডাউন */}
                    {item.variant && (
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          aria-label={`Change option for ${item.name}`}
                          onClick={() => {
                            setItemToEdit(item);
                            setIsVariantModalOpen(true);
                          }}
                          className="flex min-h-10 items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 text-sm transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                        >
                          {item.variant} <HiChevronDown size={14} />
                        </button>
                      </div>
                    )}

                    <p className="mt-2 text-lg font-extrabold text-primary">
                      ৳ {Number(item.price).toLocaleString("en-BD")}
                    </p>
                    {item.availableStock === 0 && (
                      <p className="mt-1 text-xs font-medium text-red-500">
                        Out of stock
                      </p>
                    )}
                    {isOverstock && (
                      <p className="mt-1 text-xs font-medium text-red-500">
                        Only {item.availableStock} available — please reduce
                        quantity
                      </p>
                    )}

                    <div className="mt-5 flex justify-end">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => decreaseQuantity(uniqueId)}
                          disabled={item.quantity === 1}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle text-secondary transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
                        >
                          <HiMinus size={16} />
                        </button>
                        <span className="min-w-5 text-center font-semibold text-secondary">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => increaseQuantity(uniqueId)}
                          disabled={atStockLimit}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle text-secondary transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <HiPlus size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="storefront-cart-drawer-surface absolute bottom-0 left-0 flex w-full items-center justify-between gap-4 border-t border-border-subtle bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex w-max flex-col">
            <span className="text-xs text-slate-500">Subtotal</span>

            <span className="text-lg font-extrabold text-primary">
              ৳ {total.toLocaleString("en-BD")}
            </span>
            <Link href="/cart" onClick={onClose} className="mt-1 text-xs font-semibold text-text-secondary underline underline-offset-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              View cart
            </Link>
          </div>

          <Link
            href="/checkout"
            className="flex flex-1 items-center justify-center gap-3 rounded-lg bg-primary py-3 font-bold text-white shadow-xs transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Checkout Now <HiArrowLongRight className="text-white" />
          </Link>
        </div>
      </div>
      <VariantModal
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        item={itemToEdit}
      />
    </div>
  );
}
