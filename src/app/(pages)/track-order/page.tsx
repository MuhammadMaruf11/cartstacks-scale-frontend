"use client";

import { orderFeeLabel } from "@/lib/checkoutPricing";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ordersService } from "@/services/ordersService";

// GUEST ORDER TRACKING FIX (see latest audit, item 6) — this replaces the
// old dead-end behavior where a guest's "Track Your Order" link pointed at
// the authenticated customer account page. Verification is order number +
// phone number (both required to see anything — see
// OrdersService.trackOrder on the backend for exactly what that checks).
// Authenticated customers keep using their normal account order page (see
// order-confirmation/page.tsx) — this page is guest-only by nature of what
// it asks for, though nothing stops a logged-in customer from using it too.
interface TrackedOrder {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
  customerName: string;
  shippingAddress: string;
  deliveryZoneNameSnapshot: string | null;
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  platformFee?: number;
  feeKind?: string;
  total: number;
  items: {
    productNameSnapshot: string;
    skuSnapshot: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
}

function TrackOrderForm() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("orderNumber") || "",
  );
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await ordersService.track({ orderNumber: orderNumber.trim(), phone: phone.trim() });
      setOrder(res?.data ?? res);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "No order found with that order number and phone number combination.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto max-w-2xl px-3 pb-16 pt-24 sm:px-4 sm:pt-28">
      <div className="rounded-2xl border border-border-subtle bg-white p-5 shadow-xs sm:p-8 lg:p-10">
        <h1 className="text-2xl font-bold mb-2 text-secondary">Track Your Order</h1>
        <p className="text-slate-600 mb-6">
          Enter your order number and the phone number you used at checkout.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mb-8">
          <div>
            <label htmlFor="track-order-number" className="block text-sm font-medium text-slate-700 mb-1">
              Order Number
            </label>
            <input
              id="track-order-number"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              required
              className="w-full rounded-lg border border-border-subtle px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              placeholder="e.g. ORD-000123"
            />
          </div>
          <div>
            <label htmlFor="track-phone" className="block text-sm font-medium text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              id="track-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full rounded-lg border border-border-subtle px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              placeholder="01XXXXXXXXX"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-primary py-3 font-semibold text-white transition-colors hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
          >
            {loading ? "Checking…" : "Track Order"}
          </button>
        </form>

        {error && (
          <p className="text-red-600 text-sm mb-6" role="alert">
            {error}
          </p>
        )}

        {order && (
          <div className="border-t border-slate-200 pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Order Number</p>
                <p className="font-semibold text-slate-900">{order.orderNumber}</p>
              </div>
              <span className="px-3 py-1 rounded-full text-sm font-medium bg-slate-100 text-slate-800 border border-slate-200">
                {order.status.replace(/_/g, " ")}
              </span>
            </div>

            <div>
              <p className="text-sm text-slate-500">Shipping Address</p>
              <p className="text-slate-800">
                {order.shippingAddress}
                {order.deliveryZoneNameSnapshot ? ` (${order.deliveryZoneNameSnapshot})` : ""}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-500 mb-2">Items</p>
              <div className="space-y-2">
                {order.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>
                      {item.productNameSnapshot} × {item.quantity}
                    </span>
                    <span>৳{item.lineTotal}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>৳{order.subtotal}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-৳{order.discountAmount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery Charge</span>
                <span>৳{order.deliveryCharge}</span>
              </div>
              {Number(order.platformFee) > 0 && (
                <div className="flex justify-between">
                  <span>{orderFeeLabel(order.feeKind)}</span>
                  <span>৳{order.platformFee}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base pt-1">
                <span>Total</span>
                <span>৳{order.total}</span>
              </div>
            </div>
          </div>
        )}

        <Link href="/" className="block text-center mt-8 text-sm text-slate-500 hover:text-slate-800">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  // useSearchParams() requires a Suspense boundary in the App Router (same
  // reason as the checkout page — see checkout/page.tsx).
  return (
    <Suspense fallback={<div className="text-center py-32">Loading…</div>}>
      <TrackOrderForm />
    </Suspense>
  );
}
