/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShoppingOutlined,
  TruckOutlined,
} from "@ant-design/icons";

import CartSummary from "./CartSummary";
import ShippingForm from "./ShippingForm";
import { CheckoutFormData } from "./index.schema";
import { useCartStore, getCartItemKey } from "@/store/cart.store";
import { useBuyNowStore } from "@/store/buyNow.store";
import { ordersService } from "@/services/ordersService";
import { apiErrorMessage } from "@/lib/apiError";
import {
  checkoutFingerprint,
  classifyCheckoutError,
  clearCheckoutKey,
  extractConfirmedOrder,
  getOrCreateCheckoutKey,
  submitWithRecovery,
} from "@/lib/checkoutIdempotency";
import { useMyProfile } from "@/hooks/useAccountAuth";
import { checkoutService, CheckoutQuote } from "@/services/checkoutService";
import { joinCustomerName } from "@/lib/checkoutPricing";
import { composeShippingAddress } from "@/lib/bdAddress";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useCartRevalidation } from "@/hooks/useCartRevalidation";
import useCheckoutTracking, { type TrackFormValues } from "@/hooks/useCheckoutTracking";
import { trackCheckoutStartedEvent, trackOrderCreatedEvent, trackRemoveFromCartEvent } from "@/lib/storefrontEvents";
import { getCurrentAnalyticsSessionKey } from "@/lib/visitorTracker";

export default function CheckoutComp() {
  const submittingRef = useRef(false);
  // Server-priced figures for the current cart/zone/coupon (null until a zone
  // is selected). Display only — the order itself is priced again on the server.
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const { items: cartItems, clearCart, setQuantity: setCartItemQuantity, removeItem: removeCartItem } =
    useCartStore();
  const { item: buyNowItem, clear: clearBuyNow, setQuantity: setBuyNowQuantity } =
    useBuyNowStore();

  // CART/BUY-NOW SEPARATION FIX (see latest audit, Priority 3): this used
  // to be `const isBuyNow = !!buyNowItem` — whether the checkout was in
  // "Buy Now mode" was inferred purely from whether a Buy Now item happened
  // to still be sitting in persisted storage, not from how the customer
  // actually got to this page. A customer who used Buy Now once, abandoned
  // that checkout, and later opened a completely normal Cart → Checkout
  // would have that stale Buy Now item silently take over — the cart's own
  // items would never even be shown. Checkout mode is now determined
  // explicitly by how the customer navigated here (?mode=buy-now, set only
  // by the actual Buy Now button — see ProductRight.tsx), which also
  // correctly survives a page refresh (it's part of the URL, not
  // reconstructed from whatever happens to be in storage).
  const searchParams = useSearchParams();
  const isBuyNow = searchParams.get("mode") === "buy-now";
  const items = isBuyNow ? (buyNowItem ? [buyNowItem] : []) : cartItems;
  const queryClient = useQueryClient();
  // Submission lock as STATE (drives the disabled button) and as a ref (blocks a second click in the same tick).
  const [isPlacing, setIsPlacing] = useState(false);
  // Bumped after a confirmed order: remounts the form so every field is reset.
  const [formKey, setFormKey] = useState(0);
  const completedRef = useRef(false);
  // Set when an attempt could not be confirmed: the next click retries the SAME key (no duplicate possible).
  const [unconfirmed, setUnconfirmed] = useState(false);
  const router = useRouter();

  // CART PRICE REVALIDATION + CHECKOUT LIVE STOCK VALIDATION (FINAL V1
  // POLISH PASS, sections 1 & 5) — re-fetches each line's current
  // product/variation data on checkout load so price/stock shown here (and
  // used by the guard below) isn't an indefinitely-stale localStorage
  // snapshot, and again right before order submission so stock that
  // changed while the customer was filling out the form is caught before
  // an invalid order is sent. The backend remains the final authority
  // either way (order creation independently re-validates both).
  const { isRevalidating, priceChanges, hasRevalidationError, revalidate } = useCartRevalidation(
    items,
    isBuyNow,
  );

  // CHECKOUT-QUANTITY-CONTROL FIX (see audit report) — routes a stepper
  // click from CartSummary to whichever store the current checkout mode is
  // actually backed by, so the same control works for both flows without
  // CartSummary needing to know which one it is.
  const handleQuantityChange = (uniqueId: string, quantity: number) => {
    if (isBuyNow) {
      setBuyNowQuantity(quantity);
    } else {
      setCartItemQuantity(uniqueId, quantity);
    }
  };

  // CHECKOUT REMOVE-ITEM FIX (see latest audit, Priority 1/8) — Cart
  // Checkout previously had no way to remove a line item at all (only
  // quantity +/-, and decreasing below 1 is blocked by the stepper itself
  // — see cart.store.ts's setQuantity clamp). Buy Now checkout has nothing
  // meaningful to "remove" (there's only ever the one item); clearing the
  // whole Buy Now state is the equivalent action there.
  const handleRemoveItem = (uniqueId: string) => {
    // PHASE 04 - visitor-initiated removal on the checkout page.
    const removed = items.find((i: any) => getCartItemKey(i) === uniqueId) as any;
    if (removed) trackRemoveFromCartEvent(removed.productId, removed.productVariationId, removed.quantity);
    if (isBuyNow) {
      clearBuyNow();
    } else {
      removeCartItem(uniqueId);
    }
  };

  // Match the V1 form: configurable gateway settings cannot expose unsupported providers.
  const paymentMethods: { id: string; name: string }[] = [{ id: "cod", name: "Cash on Delivery" }];

  const handleCouponApplied = (code: string | null) => {
    setCouponCode(code);
  };

  const { isLoggedIn } = useCustomerSession();
  const { data: profileRes } = useMyProfile({ enabled: isLoggedIn });
  const profile = profileRes?.data ?? profileRes;

  // Incomplete-checkout recovery (Phase 10B): best-effort, consent-gated, silent. Stops once the order is confirmed.
  const [trackForm, setTrackForm] = useState<TrackFormValues>({ email: "", phone: "", deliveryZoneId: "", paymentMethodId: "" });
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  useCheckoutTracking({ items, form: trackForm, couponCode, isLoggedIn, placing: isPlacing, orderConfirmed });

  // PHASE 04 - "checkout started": once per page visit, only when there is something to buy. Counts only (no form values).
  const startedRef = useRef(false);
  const startedItemCount = items.reduce((n: number, i: any) => n + (Number(i.quantity) || 0), 0);
  useEffect(() => {
    if (startedRef.current || startedItemCount <= 0) return;
    startedRef.current = true;
    trackCheckoutStartedEvent(startedItemCount);
  }, [startedItemCount]);

  const placeOrderInner = async (data: CheckoutFormData): Promise<boolean> => {
    if (items.length === 0) {
      toast.error(
        isBuyNow ? "No item selected to buy." : "Your bag is empty.",
      );
      return false;
    }

    const orderableItems = items.filter((item) => item.productId);
    if (orderableItems.length < items.length) {
      toast.error(
        "Some items in your bag can't be ordered yet — please re-add them from their product page.",
      );
      return false;
    }

    // CHECKOUT LIVE STOCK VALIDATION (FINAL V1 POLISH PASS, section 5) —
    // re-checks current stock right before submission (not just the
    // snapshot taken on page load) so stock that changed while the
    // customer was filling out the shipping form is caught here instead of
    // only surfacing as a generic order-creation error. Still just a plain
    // fetch, no reservation/locking/WebSocket system.
    const liveStockIssues = await revalidate();
    if (liveStockIssues.length > 0) {
      toast.error(
        `"${liveStockIssues[0].name}" no longer has enough stock — please adjust the quantity before continuing.`,
      );
      return false;
    }

    // FRONTEND CART STOCK-AWARENESS (see latest audit, item 2) — "prevent
    // invalid checkout submission" when the cart quantity has become
    // greater than the stock snapshot (now freshly revalidated above) or
    // is known to be out of stock outright. This is a UI-level guard — the
    // backend's own stock check at order creation remains the real,
    // authoritative gate regardless of this guard.
    const stockIssue = orderableItems.find(
      (item: any) =>
        item.availableStock === 0 ||
        (item.availableStock != null && item.quantity > item.availableStock),
    );
    if (stockIssue) {
      toast.error(
        `"${stockIssue.name}" has a stock issue — please adjust the quantity before continuing.`,
      );
      return false;
    }

    const selectedMethod = paymentMethods.find(
      (m) => m.id === data.paymentMethodId,
    );
    if (!selectedMethod) {
      toast.error("Please select a valid payment method.");
      return false;
    }

    const storage = typeof window !== "undefined" ? window.sessionStorage : null;
    const addressSel = { divisionId: data.divisionId, districtId: data.districtId, thanaId: data.thanaId };
    const payload = {
      customerName: joinCustomerName(data.firstName, data.lastName),
      customerPhone: data.phone,
      customerEmail: data.email || undefined,
      // MINI PHASE 12: the readable one-line address stays in shippingAddress (house/road, Thana, District, Division);
      // the ids go alongside so the server can validate the chain and store the structured snapshot on the order.
      shippingAddress: composeShippingAddress(addressSel, data.address),
      address: { ...addressSel, line: data.address.trim() },
      items: orderableItems.map((item) => ({
        productId: item.productId!,
        productVariationId: item.productVariationId,
        quantity: item.quantity,
      })),
      // The delivery charge and COD fee are never sent: the server prices the order itself.
      deliveryZoneId: data.deliveryZoneId,
      paymentGateway: selectedMethod.name,
      ...(couponCode && { couponCode }),
    };
    // One key per checkout attempt, persisted with a fingerprint of what is ordered and re-sent on every retry.
    const idempotencyKey = getOrCreateCheckoutKey(
      storage,
      checkoutFingerprint({
        items: payload.items,
        phone: data.phone,
        deliveryZoneId: data.deliveryZoneId,
        couponCode,
      }),
    );

    setIsPlacing(true);
    // Automatic retries apply ONLY to ambiguous failures (no response / 5xx), always with the same key.
    const outcome = await submitWithRecovery(() => ordersService.create({
      ...payload,
      idempotencyKey,
      analyticsSessionKey: getCurrentAnalyticsSessionKey() ?? undefined,
    }));

    if (outcome.status === "confirmed") {
      const order = extractConfirmedOrder(outcome.value);
      if (order) {
        // CONFIRMED by the server (order committed) — only now is anything cleared.
        completedRef.current = true;
        setOrderConfirmed(true);
        // PHASE 04 - the order is committed on the server; the id makes this event idempotent. Totals only, no customer data.
        trackOrderCreatedEvent(order.id ?? order.orderNumber, items.reduce((n: number, i: any) => n + (Number(i.quantity) || 0), 0));
        clearCheckoutKey(storage);
        try {
          sessionStorage.setItem("last-order", JSON.stringify(order));
        } catch {
          // private browsing / quota: the confirmation page falls back to the order number in the URL
        }
        // Only clear the store the order actually came from — a Buy Now purchase must never wipe the cart.
        if (isBuyNow) clearBuyNow();
        else clearCart();
        setQuote(null);
        setCouponCode(null);
        setUnconfirmed(false);
        setFormKey((k) => k + 1); // reset every form field
        queryClient.invalidateQueries({ queryKey: ["orders"] });
        toast.success(`Order ${order.orderNumber} placed successfully!`);
        router.push(`/order-confirmation?orderNumber=${encodeURIComponent(order.orderNumber)}`);
        return true; // lock stays held: this page is done, a second submit is impossible
      }
      // 2xx without an order number should never happen; treat as unconfirmed so nothing is cleared and a retry is safe.
      setUnconfirmed(true);
      toast.error("We couldn't confirm your order. Please press Place Order again — it will not create a duplicate.");
      setIsPlacing(false);
      return false;
    }

    setIsPlacing(false);
    if (outcome.status === "failed") {
      // Definitive: the server refused BEFORE creating the order. Cart + form are untouched; the customer can fix and retry.
      toast.error(apiErrorMessage(outcome.error, "Failed to place the order. Please check your details and try again."));
      return false;
    }
    // Unconfirmed: the order may or may not exist. Cart + form + key are all preserved.
    setUnconfirmed(true);
    toast.error(
      "We couldn't confirm your order because of a connection problem. Your details are saved — press Place Order again. It's safe: you won't be charged twice or get a duplicate.",
      { duration: 8000 },
    );
    return false;
  };

  // DUPLICATE-SUBMISSION GUARD — a ref (not state) so a second click/Enter in the same tick, before React re-renders the
  // disabled button, cannot start a second request. Released when the attempt failed or was left unconfirmed (so the
  // customer can retry with the same idempotency key); kept after a confirmed order (the page navigates away).
  const handlePlaceOrder = async (data: CheckoutFormData) => {
    if (submittingRef.current || completedRef.current) return;
    submittingRef.current = true;
    let keepLock = false;
    try {
      keepLock = await placeOrderInner(data);
    } catch (err) {
      // Unexpected client-side error BEFORE/AROUND submission: never clear anything.
      console.error("Checkout submit error:", err);
      if (classifyCheckoutError(err) === "definitive") toast.error("Something went wrong. Please try again.");
      setIsPlacing(false);
    } finally {
      // an early validation stop (returns false) or a failure releases the lock; a confirmed order keeps it
      if (!keepLock) submittingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg pb-12">
      <div className="container mx-auto max-w-7xl px-3 pt-6 sm:px-5 sm:pt-8 lg:px-6">
        {/* Page Header */}
        <div className="mb-6 sm:mb-8 text-center md:text-left">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-secondary">
            Checkout
          </h1>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 sm:gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Left Column: Cart Summary */}
          <div className="lg:col-span-6 xl:col-span-5 space-y-6 lg:sticky lg:top-28">
            <div className="storefront-checkout-card overflow-hidden rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-6">
              <div className="flex items-center gap-2 pb-4 mb-6 border-b border-slate-100">
                <ShoppingOutlined className="text-lg text-primary" />
                <h2 className="text-lg font-bold text-slate-800">
                  Order Summary
                </h2>
                <span className="ml-auto text-xs font-semibold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
                  {items.length} {items.length === 1 ? "Item" : "Items"}
                </span>
              </div>

              {priceChanges.length > 0 && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {priceChanges.length === 1
                    ? `The price of "${priceChanges[0].name}" has changed since it was added to your bag — the total below reflects the current price.`
                    : "Some item prices have changed since they were added to your bag — the total below reflects current prices."}
                </div>
              )}

              {/* REVALIDATION NETWORK FAILURE (final polish pass, item 8) —
                  non-blocking notice only; order creation on the backend
                  still independently validates price/stock regardless of
                  whether this check could run. */}
              {hasRevalidationError && !isRevalidating && (
                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  We couldn&apos;t fully re-check the latest price/stock for your items — the prices shown may not be current. You can still place your order; it will be verified again at checkout.
                </div>
              )}

              <CartSummary
                items={items}
                quote={quote}
                onCouponApplied={handleCouponApplied}
                onQuantityChange={handleQuantityChange}
                onRemoveItem={handleRemoveItem}
              />
            </div>

            {/* Payment info — only what the store actually supports (COD). */}
            <div className="storefront-checkout-card flex items-center gap-3 rounded-xl border border-border-subtle bg-white p-3.5 shadow-xs">
              <TruckOutlined className="text-xl text-secondary" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-slate-800">Cash on Delivery</p>
                <p className="text-[11px] text-slate-500">Pay when your order arrives</p>
              </div>
            </div>
          </div>

          {/* Right Column: Shipping & Payment Form */}
          <div className="lg:col-span-6 xl:col-span-7">
            <div className="storefront-checkout-card rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-6 md:p-8">
              <div className="flex items-center gap-2 pb-4 mb-6 border-b border-slate-100">
                <div className="flex items-center justify-center w-7 h-7 rounded-full bg-secondary text-white text-xs font-bold">
                  2
                </div>
                <h2 className="text-lg font-bold text-foreground sm:text-xl">
                  Shipping & Payment Details
                </h2>
              </div>

              {unconfirmed && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Your last attempt could not be confirmed. Press Place Order to retry safely — it will not create a duplicate order.
                </div>
              )}
              <ShippingForm
                key={formKey}
                items={items}
                onSubmit={handlePlaceOrder}
                onQuoteChange={setQuote}
                couponCode={couponCode}
                isSubmitting={isPlacing || isRevalidating}
                defaultProfile={isLoggedIn ? profile : undefined}
                onFormChange={setTrackForm}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
