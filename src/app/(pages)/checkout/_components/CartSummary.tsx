/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useState } from "react";
import { checkoutService, CheckoutQuote } from "@/services/checkoutService";
import { getCartItemKey } from "@/store/cart.store";
import Image from "next/image";
import { Input, Button } from "antd";
import toast from "react-hot-toast";
import { useMyCoupons } from "@/hooks/useAccountAuth";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { codFeeLine, formatTakaAmount } from "@/lib/checkoutPricing";

interface CartSummaryItem {
  sku: string;
  name: string;
  price: number;
  image: string;
  quantity: number;
  variant: string;
  productId?: string;
  productVariationId?: string;
  // Present when the item's originating variation carries a known stock
  // figure — used only to cap the stepper's [+] button, never displayed as
  // a number (see the Product Details page for the same rule).
  availableStock?: number;
}

export default function CartSummary({
  items,
  quote,
  onCouponApplied,
  onQuantityChange,
  onRemoveItem,
}: {
  items: CartSummaryItem[];
  // Server-priced totals (delivery charge, COD fee, grand total) for the
  // selected zone; null until a delivery area is chosen.
  quote: CheckoutQuote | null;
  onCouponApplied: (code: string | null, discountAmount: number) => void;
  // CHECKOUT-QUANTITY-CONTROL FIX (see audit report, "Checkout Quantity"
  // section) — there was previously no way to change quantity on this page
  // at all. The actual state update (cart item vs. the single Buy Now item)
  // differs depending on which flow the customer is in, so that decision is
  // left to the parent (CheckoutComp) rather than duplicated here.
  onQuantityChange: (uniqueId: string, quantity: number) => void;
  // CHECKOUT REMOVE-ITEM FIX (see latest audit, Priority 1/8) — same
  // reasoning as onQuantityChange: which store an "×" click actually
  // clears (a cart line vs. the whole Buy Now item) is a parent concern.
  onRemoveItem: (uniqueId: string) => void;
}) {
  const [couponCode, setCouponCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [appliedForSubtotal, setAppliedForSubtotal] = useState<number | null>(
    null,
  );
  const [isValidating, setIsValidating] = useState(false);

  // Logged-in customers' own usable coupons, tap to fill the code box. Purely
  // a convenience: Apply still goes through the server validation, and the
  // order re-validates it again.
  const { isLoggedIn } = useCustomerSession();
  const { data: myCouponsRes } = useMyCoupons({ enabled: isLoggedIn });
  const myCoupons: any[] =
    (myCouponsRes?.data ?? myCouponsRes ?? []).filter?.(
      (c: any) => c.status === "ACTIVE",
    ) ?? [];

  const subtotal = items.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );

  // MINI PHASE 11: COD Fee line (1% of the product price). The server quote is authoritative; the local estimate is only
  // shown before a delivery area exists, and is never sent anywhere.
  const codFee = codFeeLine({ quote, localSubtotal: subtotal });

  // A coupon discount was computed against the subtotal *at the moment it
  // was applied*. Changing quantity (the point of this fix) changes the
  // subtotal afterwards, so a stale discount would otherwise be shown
  // against a total it no longer matches. The backend re-validates the
  // coupon for real from `couponCode` at order creation regardless (this is
  // a preview-only staleness issue, not a pricing-integrity one — see
  // OrdersService.create()), but showing a wrong preview during checkout is
  // still confusing, so drop it and ask the customer to re-apply.
  useEffect(() => {
    if (appliedForSubtotal !== null && appliedForSubtotal !== subtotal) {
      setDiscount(0);
      setAppliedForSubtotal(null);
      onCouponApplied(null, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidating(true);
    try {
      const res = await checkoutService.validateCoupon({
        code: couponCode.trim(),
        subtotal,
      });
      const result = res?.data ?? res;
      setDiscount(result.discountAmount);
      setAppliedForSubtotal(subtotal);
      onCouponApplied(couponCode.trim(), result.discountAmount);
      if (result.discountScope === "DELIVERY") {
        // No subtotal changes for this kind of coupon — the code is still
        // sent with the order and the actual delivery discount is applied
        // there (see OrdersService.create()), once the delivery zone is
        // known. Confirming with the wrong "You saved ৳0" wording would be
        // misleading.
        toast.success(
          result.note ||
            "Coupon applied — your delivery charge discount will be applied when you place your order.",
        );
      } else {
        toast.success(`Coupon applied! You saved ৳${result.discountAmount}`);
      }
    } catch (err: any) {
      setDiscount(0);
      setAppliedForSubtotal(null);
      onCouponApplied(null, 0);
      toast.error(
        err?.response?.data?.message || "Invalid or expired coupon code",
      );
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-white">
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3.5 sm:px-5">
        <h2 className="text-lg font-bold text-foreground sm:text-xl">
          Your Bag
        </h2>
        <span className="text-xs font-medium text-slate-500">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div className="divide-y divide-border-subtle">
          {items.map((item) => {
            // CART-ITEM-IDENTITY FIX (see latest audit, Priority 5) — same
            // shared key function the store and CartDrawer use.
            const uniqueId = getCartItemKey(item);
            const atMax =
              item.availableStock != null &&
              item.quantity >= item.availableStock;
            // FRONTEND CART STOCK-AWARENESS (see latest audit, item 2) —
            // "current cart quantity became greater than current stock"
            // (e.g. the item was added when more was available, and stock
            // has since dropped) must be surfaced clearly here, not silently
            // allowed through to order submission.
            const isOverstock =
              item.availableStock != null &&
              item.quantity > item.availableStock;
            const imgSrc =
              typeof item.image === "string" && item.image.trim()
                ? item.image
                : "/images/placeholder.avif";

            return (
              <div
                key={uniqueId}
                className="flex items-start gap-3 sm:gap-4 py-3.5 first:pt-0"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-white sm:h-20 sm:w-20">
                  <Image
                    src={imgSrc}
                    alt={item.name}
                    fill
                    sizes="80px"
                    className="object-contain p-1"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                      {item.name}
                    </h4>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(uniqueId)}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-base leading-none text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      aria-label={`Remove ${item.name} from bag`}
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span>৳{formatTakaAmount(item.price)} each</span>
                    {item.variant && (
                      <span className="inline-flex max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {item.variant}
                      </span>
                    )}
                  </div>

                  {!item.productId && (
                    <p className="mt-1.5 text-xs text-red-600">
                      This item can&apos;t be ordered yet — please re-add it
                      from the product page.
                    </p>
                  )}
                  {item.availableStock === 0 && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      Out of stock — please remove this item to continue.
                    </p>
                  )}
                  {isOverstock && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      Only {item.availableStock} available — please reduce the
                      quantity to continue.
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex h-10 items-center overflow-hidden rounded-lg border border-border-subtle bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          onQuantityChange(
                            uniqueId,
                            Math.max(1, item.quantity - 1),
                          )
                        }
                        disabled={item.quantity <= 1}
                        className="flex h-10 w-10 shrink-0 items-center justify-center text-sm font-medium text-slate-700 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-xs font-semibold text-slate-900 select-none sm:text-sm">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onQuantityChange(uniqueId, item.quantity + 1)
                        }
                        disabled={atMax}
                        className="flex h-10 w-10 shrink-0 items-center justify-center text-sm font-medium text-slate-700 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        +
                      </button>
                    </div>

                    <p className="text-sm font-bold text-slate-900">
                      ৳{formatTakaAmount(item.price * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="Coupon code"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            className="h-10 flex-1"
          />
          <Button
            loading={isValidating}
            onClick={handleApplyCoupon}
            className="h-10 shrink-0 rounded-lg px-5 font-medium"
          >
            Apply
          </Button>
        </div>

        {myCoupons.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {myCoupons.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCouponCode(c.code)}
                className="rounded-full border border-dashed border-primary px-2.5 py-0.5 font-mono text-xs text-primary transition-colors hover:bg-primary hover:text-white cursor-pointer"
              >
                {c.code}
              </button>
            ))}
          </div>
        )}

        {/* Once a delivery area is selected every figure below comes from the
            server quote (the same calculation the placed order uses). Before
            that only the locally known subtotal/coupon preview is shown, and
            no grand total — the delivery charge is not known yet. */}
        <div className="mt-4 space-y-2.5 border-t border-border-subtle pt-4 text-sm">
          <div className="flex items-center justify-between gap-2 text-slate-700">
            <span>Subtotal</span>
            <span className="font-medium text-slate-900">
              ৳{formatTakaAmount(quote?.subtotal ?? subtotal)}
            </span>
          </div>
          {(quote?.discountAmount ?? discount) > 0 && (
            <div className="flex items-center justify-between gap-2 text-emerald-600">
              <span>Discount</span>
              <span className="font-medium">
                -৳{formatTakaAmount(quote?.discountAmount ?? discount)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-slate-700">
            <span>Delivery Charge</span>
            <span className="text-right font-medium text-slate-900">
              {quote
                ? `৳${formatTakaAmount(quote.deliveryCharge)}`
                : "Select delivery area"}
            </span>
          </div>
          {/* MINI PHASE 11: the Platform Fee line is gone. COD Fee = 1% of the product price, shown from the server quote once a
              delivery area is chosen (already inside the Grand Total below, counted once); before that, the same rule on the local
              subtotal as an estimate. */}
          {codFee.amount > 0 && (
            <div
              className="flex items-center justify-between gap-2 text-slate-700"
              data-testid="cod-fee-row"
            >
              <span>
                COD Fee{quote?.codDeliveryCategory === "INSIDE_DHAKA" ? " · Inside Dhaka" : quote?.codDeliveryCategory === "OUTSIDE_DHAKA" ? " · Outside Dhaka" : ""}{codFee.source === "estimate" ? " (1%)" : ""}
              </span>
              <span
                className="font-medium text-slate-900"
                data-testid="cod-fee-amount"
              >
                ৳{formatTakaAmount(codFee.amount)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3 text-base font-bold text-slate-900">
            <span>Grand Total</span>
            <span>{quote ? `৳${formatTakaAmount(quote.total)}` : "—"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
