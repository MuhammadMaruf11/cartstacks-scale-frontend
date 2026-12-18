"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircleOutlined, UserOutlined, PhoneOutlined, EnvironmentOutlined } from "@ant-design/icons";
import { useCustomerSession } from "@/hooks/useCustomerSession";

interface ConfirmedOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  total?: number;
}

export default function OrderConfirmationPage() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("orderNumber");
  const [order, setOrder] = useState<ConfirmedOrder | null>(null);
  // GUEST ORDER TRACKING FIX (see latest audit, item 6) — the "Track Your
  // Order" link below used to always point at the authenticated customer
  // account page (/account/orders/:id), which is a dead end for anyone who
  // checked out as a guest (the common case for a brand-new customer) —
  // they'd just get bounced to a login they may not have an account for.
  // This only needs to know WHETHER a customer is logged in, not who, so a
  // cookie presence check is enough — no extra request.
  const { isLoggedIn: isAuthenticated } = useCustomerSession();

  // The full order is handed off from checkout via sessionStorage (see
  // checkout/_components/index.tsx) rather than re-fetched here — there's
  // no safe public "get order by number" endpoint (guessing/incrementing
  // an id or order number must not expose another customer's name, phone,
  // and address), and guest checkout means this page can't rely on being
  // authenticated either. Only used if it actually matches the order
  // number in the URL, so a stale leftover from a previous order (or a
  // bookmarked/shared confirmation link opened later) never displays the
  // wrong person's details — it just falls back to the order number alone,
  // same as before this change.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("last-order");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.orderNumber && parsed.orderNumber === orderNumber) {
        setOrder(parsed);
      }
    } catch {
      // Malformed/inaccessible storage — just fall back to the order
      // number alone below.
    }
  }, [orderNumber]);

  return (
    <div className="container mx-auto max-w-2xl px-3 pb-16 pt-24 sm:px-4 sm:pt-28">
      <div className="rounded-2xl border border-border-subtle bg-white p-5 text-center shadow-xs sm:p-8 lg:p-10">
        <CheckCircleOutlined className="text-6xl text-green-500 mb-6" />
        <h1 className="text-2xl sm:text-3xl font-bold mb-2 text-secondary">
          Thank you for your order!
        </h1>

        {orderNumber && (
          <p className="text-base sm:text-lg text-slate-600 mb-6">
            Your order number is{" "}
            <span className="font-semibold text-slate-900">{orderNumber}</span>.
            Please save this for tracking or support.
          </p>
        )}

        {order ? (
          <div className="mb-8 space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4 text-left sm:p-6">
            <div className="flex items-start gap-3">
              <UserOutlined className="text-slate-400 mt-1" />
              <div>
                <p className="text-xs text-slate-500">Customer Name</p>
                <p className="font-medium text-slate-800">{order.customerName}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <PhoneOutlined className="text-slate-400 mt-1" />
              <div>
                <p className="text-xs text-slate-500">Phone Number</p>
                <p className="font-medium text-slate-800">{order.customerPhone}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <EnvironmentOutlined className="text-slate-400 mt-1" />
              <div>
                <p className="text-xs text-slate-500">Shipping Address</p>
                <p className="font-medium text-slate-800">{order.shippingAddress}</p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-slate-600 mb-8">
            We&apos;ll contact you shortly to confirm your order details.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="bg-primary text-white px-6 py-3 rounded-lg font-medium hover:bg-secondary/90 transition-colors"
          >
            Continue Shopping
          </Link>
          {isAuthenticated && order?.id ? (
            <Link
              href={`/account/orders/${order.id}`}
              className="border border-slate-300 text-slate-800 px-6 py-3 rounded-lg font-medium hover:bg-slate-50 transition-colors"
            >
              Track Your Order
            </Link>
          ) : (
            orderNumber && (
              <Link
                href={`/track-order?orderNumber=${encodeURIComponent(orderNumber)}`}
                className="border border-slate-300 text-slate-800 px-6 py-3 rounded-lg font-medium hover:bg-slate-50 transition-colors"
              >
                Track Your Order
              </Link>
            )
          )}
        </div>
      </div>
    </div>
  );
}
