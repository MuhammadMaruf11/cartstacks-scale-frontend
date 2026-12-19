"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { HiMinus, HiPlus, HiX } from "react-icons/hi";
import { HiArrowLongRight } from "react-icons/hi2";
import { useCartRevalidation } from "@/hooks/useCartRevalidation";
import { getCartItemKey, useCartStore } from "@/store/cart.store";

const subscribeClientReady = () => () => {};
const getClientReadySnapshot = () => true;
const getServerReadySnapshot = () => false;

function CartContents() {
  const clientReady = useSyncExternalStore(
    subscribeClientReady,
    getClientReadySnapshot,
    getServerReadySnapshot,
  );
  const items = useCartStore((state) => state.items);
  const increaseQuantity = useCartStore((state) => state.increaseQuantity);
  const decreaseQuantity = useCartStore((state) => state.decreaseQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const visibleItems = clientReady ? items : [];

  useCartRevalidation(visibleItems, false);

  const subtotal = visibleItems.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  );

  return (
    <main className="storefront-cart-page storefront-page-container mx-auto w-full max-w-7xl px-4 pb-8 pt-32 sm:px-6 sm:pb-12 sm:pt-36 lg:px-8">
      <header className="mb-7 flex flex-col gap-2 border-b border-border-subtle pb-5 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.16em] text-text-muted">Your selection</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Shopping cart</h1>
          <p className="mt-2 text-sm text-text-secondary">Review your items before continuing to checkout.</p>
        </div>
        <Link href="/products" className="w-fit text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          Continue shopping
        </Link>
      </header>

      {!clientReady ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-busy="true">
          <div className="storefront-cart-panel h-56 animate-pulse rounded-2xl bg-surface-muted" />
          <div className="storefront-cart-panel h-56 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      ) : visibleItems.length === 0 ? (
        <section className="storefront-empty-state rounded-2xl border border-border-subtle bg-white px-5 py-16 text-center sm:py-20">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-primary" aria-hidden="true">
            <HiArrowLongRight className="rotate-180 text-2xl" />
          </span>
          <h2 className="text-xl font-semibold text-foreground">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-text-secondary">Browse the store and add products you would like to order.</p>
          <Link href="/products" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Explore products
          </Link>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
          <section className="storefront-cart-panel min-w-0 rounded-2xl border border-border-subtle bg-white p-4 sm:p-6" aria-label="Cart items">
            <div className="mb-2 flex items-center justify-between border-b border-border-subtle pb-4">
              <h2 className="text-base font-semibold text-foreground">Items</h2>
              <span className="text-sm text-text-muted" aria-live="polite">{visibleItems.length} {visibleItems.length === 1 ? "item" : "items"}</span>
            </div>
            <ul className="divide-y divide-border-subtle">
              {visibleItems.map((item) => {
                const key = getCartItemKey(item);
                const image = typeof item.image === "string" && item.image.trim() ? item.image : "/images/placeholder.avif";
                const atStockLimit = item.availableStock !== undefined && item.quantity >= item.availableStock;
                return (
                  <li key={key} className="flex min-w-0 gap-3 py-5 first:pt-4 sm:gap-5">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface-muted sm:h-24 sm:w-24">
                      <Image src={image} alt={item.name} fill sizes="96px" className="object-contain p-2" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="break-words text-sm font-semibold leading-5 text-foreground sm:text-base">{item.name}</h3>
                          {item.variant && <p className="mt-1 break-words text-xs text-text-muted">{item.variant}</p>}
                        </div>
                        <button type="button" onClick={() => removeItem(key)} aria-label={`Remove ${item.name} from cart`} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                          <HiX className="text-lg" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex h-10 items-center rounded-lg border border-border-subtle" aria-label={`Quantity for ${item.name}`}>
                          <button type="button" onClick={() => decreaseQuantity(key)} disabled={item.quantity <= 1} aria-label={`Decrease quantity of ${item.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-l-lg text-text-secondary transition hover:bg-surface-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-primary"><HiMinus aria-hidden="true" /></button>
                          <span className="min-w-9 text-center text-sm font-semibold tabular-nums" aria-live="polite">{item.quantity}</span>
                          <button type="button" onClick={() => increaseQuantity(key)} disabled={atStockLimit} aria-label={`Increase quantity of ${item.name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-r-lg text-text-secondary transition hover:bg-surface-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-primary"><HiPlus aria-hidden="true" /></button>
                        </div>
                        <p className="text-sm font-semibold tabular-nums text-foreground">৳{(Number(item.price) * item.quantity).toLocaleString("en-BD")}</p>
                      </div>
                      {item.availableStock === 0 && <p className="mt-2 text-xs font-medium text-error">Currently out of stock</p>}
                      {item.availableStock !== undefined && item.quantity > item.availableStock && <p className="mt-2 text-xs font-medium text-error">Quantity is above the currently available stock. Adjust before checkout.</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside className="storefront-cart-panel rounded-2xl border border-border-subtle bg-white p-5 sm:p-6 lg:sticky lg:top-28">
            <h2 className="text-base font-semibold text-foreground">Order summary</h2>
            <div className="mt-5 flex items-center justify-between border-b border-border-subtle pb-4 text-sm">
              <span className="text-text-secondary">Subtotal</span>
              <span className="font-semibold tabular-nums text-foreground">৳{subtotal.toLocaleString("en-BD")}</span>
            </div>
            <p className="mt-4 text-xs leading-5 text-text-muted">Delivery charges, discounts and final totals are calculated during checkout.</p>
            <Link href="/checkout" className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Continue to checkout <HiArrowLongRight aria-hidden="true" className="text-lg" />
            </Link>
            <p className="mt-3 text-center text-[11px] leading-5 text-text-muted">Your order total is confirmed by the store at checkout.</p>
          </aside>
        </div>
      )}
    </main>
  );
}

export default function CartPage() {
  return <CartContents />;
}
