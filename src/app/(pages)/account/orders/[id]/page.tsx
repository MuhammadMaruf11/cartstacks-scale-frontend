/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { orderFeeLabel } from "@/lib/checkoutPricing";
import { orderItemPricingBreakdown } from "@/lib/orderItemPricing";
import { use } from "react";
import Link from "next/link";
import { Skeleton, Button } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import {
  MdArrowBack,
  MdCheckCircle,
  MdLocalShipping,
  MdLocationOn,
  MdPayment,
  MdReceipt,
  MdShoppingBag,
} from "react-icons/md";
import { useRequireCustomerAuth } from "@/hooks/useRequireCustomerAuth";
import { useMyOrderDetail } from "@/hooks/useAccountAuth";
import { useDownloadMyInvoicePdf } from "@/hooks/usePaymentsInvoices";
import { useMyOrderTimeline } from "@/hooks/useAccountAuth";

const STATUS_STYLING: Record<string, { bg: string; label: string }> = {
  PENDING: {
    bg: "bg-amber-50 text-amber-700 border-amber-200",
    label: "Pending",
  },
  CONFIRMED: {
    bg: "bg-cyan-50 text-cyan-700 border-cyan-200",
    label: "Confirmed",
  },
  PROCESSING: {
    bg: "bg-blue-50 text-blue-700 border-blue-200",
    label: "Processing",
  },
  READY_TO_SHIP: {
    bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
    label: "Ready to Ship",
  },
  SHIPPED: {
    bg: "bg-purple-50 text-purple-700 border-purple-200",
    label: "Shipped",
  },
  COMPLETED: {
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    label: "Delivered",
  },
  CANCELLED: {
    bg: "bg-rose-50 text-rose-700 border-rose-200",
    label: "Cancelled",
  },
  RETURNED: {
    bg: "bg-orange-50 text-orange-700 border-orange-200",
    label: "Returned",
  },
  REFUNDED: {
    bg: "bg-pink-50 text-pink-700 border-pink-200",
    label: "Refunded",
  },
  FAILED_DELIVERY: {
    bg: "bg-red-50 text-red-700 border-red-200",
    label: "Delivery Failed",
  },
};

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { isChecking } = useRequireCustomerAuth();
  const { data, isLoading, isError, refetch } = useMyOrderDetail(id, { enabled: !isChecking });
  const { data: timelineRes } = useMyOrderTimeline(id, { enabled: !isChecking });
  const timeline = (timelineRes as any)?.data ?? timelineRes;
  // status -> when it happened (first occurrence), from the real audit trail
  const reachedAt: Record<string, string> = {};
  for (const e of timeline?.events ?? []) {
    if (!reachedAt[e.status]) reachedAt[e.status] = e.at;
  }
  const { mutate: downloadInvoice, isPending: isDownloading } =
    useDownloadMyInvoicePdf();

  const order = data?.data ?? data;

  if (isChecking || isLoading) {
    return (
      <div className="bg-white border border-border-subtle rounded-2xl p-6 shadow-xs space-y-4">
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  if (isError) {
    return <div role="alert" className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
      <p>We couldn’t load this order.</p>
      <button type="button" className="mt-2 underline" onClick={() => void refetch()}>Try again</button>
    </div>;
  }

  if (!order) {
    return (
      <div className="bg-white border border-border-subtle rounded-2xl p-12 text-center shadow-xs space-y-4">
        <p className="text-slate-600 text-lg font-medium">
          Order details not found.
        </p>
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <MdArrowBack size={18} /> Back to My Orders
        </Link>
      </div>
    );
  }

  const HAPPY_PATH = [
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "READY_TO_SHIP",
    "SHIPPED",
    "COMPLETED",
  ];
  const HAPPY_PATH_LABELS: Record<string, string> = {
    PENDING: "Placed",
    CONFIRMED: "Confirmed",
    PROCESSING: "Processing",
    READY_TO_SHIP: "Ready to Ship",
    SHIPPED: "Shipped",
    COMPLETED: "Delivered",
  };
  const isBranchedStatus = [
    "CANCELLED",
    "RETURNED",
    "REFUNDED",
    "FAILED_DELIVERY",
  ].includes(order.status);
  const currentStepIndex = HAPPY_PATH.indexOf(order.status);
  const statusStyle = STATUS_STYLING[order.status] ?? {
    bg: "bg-surface-bg text-slate-700 border-border-subtle",
    label: order.status,
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Back button & Order Header */}
      <div>
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary transition-colors mb-3"
        >
          <MdArrowBack size={16} /> Back to Orders
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-secondary">
                Order #{order.orderNumber}
              </h1>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${statusStyle.bg} border-border-subtle`}
              >
                {statusStyle.label}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Placed on{" "}
              {new Date(order.createdAt).toLocaleDateString("en-US", {
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Order Status Timeline Tracker */}
      <div className="bg-white border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="font-semibold text-base text-slate-900 flex items-center gap-2">
          <MdLocalShipping size={20} className="text-primary" /> Order Status
          Timeline
        </h2>

        {isBranchedStatus ? (
          <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 text-sm text-rose-800 border-border-subtle">
            This order was{" "}
            <span className="font-bold">{order.status.toLowerCase()}</span>.
            Please contact customer support if you need further assistance.
          </div>
        ) : (
          <div className="overflow-x-auto no-scrollbar py-2">
            <div className="flex items-center justify-between min-w-150 px-2">
              {HAPPY_PATH.map((step, idx) => {
                const isDone = currentStepIndex >= 0 && idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;

                return (
                  <div
                    key={step}
                    className="flex items-center flex-1 last:flex-none"
                  >
                    <div className="flex flex-col items-center shrink-0 group">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                          isDone
                            ? "bg-primary text-white shadow-xs"
                            : "bg-surface-muted text-slate-400"
                        } ${isCurrent ? "ring-4 ring-primary/20" : ""}`}
                      >
                        {isDone ? <MdCheckCircle size={18} /> : idx + 1}
                      </div>
                      <span
                        className={`text-xs mt-2 text-center font-medium ${
                          isDone ? "text-slate-900" : "text-slate-400"
                        }`}
                      >
                        {HAPPY_PATH_LABELS[step]}
                      </span>
                      {reachedAt[step] && (
                        <span className="text-[10px] text-slate-400 mt-0.5 text-center">
                          {new Date(reachedAt[step]).toLocaleString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>

                    {idx < HAPPY_PATH.length - 1 && (
                      <div
                        className={`h-1 w-full mx-2 rounded-full transition-colors ${
                          idx < currentStepIndex
                            ? "bg-primary"
                            : "bg-surface-muted"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Grid: Delivery Info & Payment Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Delivery Details */}
        <div className="bg-white border border-border-subtle rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="font-semibold text-base text-slate-900 flex items-center gap-2 border-b border-border-subtle pb-2.5">
            <MdLocationOn size={20} className="text-primary" /> Delivery
            Address
          </h2>
          <div className="text-sm space-y-1 text-slate-600">
            <p className="font-semibold text-slate-900">{order.customerName}</p>
            <p className="text-slate-500">{order.customerPhone}</p>
            <p className="pt-1 leading-relaxed text-slate-700">
              {order.shippingAddress}
            </p>
          </div>
        </div>

        {/* Payment & Invoice Status */}
        <div className="bg-white border border-border-subtle rounded-2xl p-5 shadow-xs space-y-3 flex flex-col justify-between">
          <div>
            <h2 className="font-semibold text-base text-slate-900 flex items-center gap-2 border-b border-border-subtle pb-2.5">
              <MdPayment size={20} className="text-primary" /> Payment &
              Invoice
            </h2>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-slate-500">Payment Status</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  order.paymentStatus === "PAID"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {({ PAID: "Paid", PARTIALLY_PAID: "Partially paid", REFUNDED: "Refunded", FAILED: "Failed" } as Record<string, string>)[order.paymentStatus] ?? "Pay on delivery"}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-border-subtle">
            {/* The invoice exists from confirmation onward and stays
                available for the life of the order (even if it is later
                cancelled) — so this keys off the invoice itself, not the
                current status. */}
            {order.invoice ? (
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-400">Invoice Number</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {order.invoice.invoiceNumber}
                  </p>
                </div>
                <Button
                  type="primary"
                  icon={<DownloadOutlined />}
                  loading={isDownloading}
                  disabled={!order.id || isDownloading}
                  onClick={() =>
                    order.id &&
                    downloadInvoice({
                      orderId: order.id,
                      filename: `${order.invoice.invoiceNumber}.pdf`,
                    })
                  }
                  className="bg-primary! hover:bg-black! rounded-xl! text-xs font-medium h-9!"
                >
                  Download PDF
                </Button>
              </div>
            ) : (
              !isBranchedStatus && (
                <div className="flex items-center gap-2 text-xs text-slate-400 bg-surface-bg p-2.5 rounded-xl">
                  <MdReceipt size={18} className="shrink-0" />
                  <span>
                    {order.status === "PENDING"
                      ? "Your invoice will be available once the order is confirmed."
                      : "Your invoice is being prepared. Please check again shortly."}
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Order Items Table / Summary */}
      <div className="bg-white border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="font-semibold text-base text-slate-900 flex items-center gap-2 border-b border-border-subtle pb-3">
          <MdShoppingBag size={20} className="text-primary" /> Order Summary
        </h2>

        <div className="divide-y divide-border-subtle">
          {order.items?.map((item: any) => (
            <div
              key={item.id}
              className="py-3 flex items-center justify-between gap-4 text-sm"
            >
              <div className="space-y-0.5">
                <p className="font-medium text-slate-900">
                  {item.productNameSnapshot}
                </p>
                <p className="text-xs text-slate-400">Qty: {item.quantity}</p>
                {(() => {
                  const pricing = orderItemPricingBreakdown(item);
                  if (!pricing) return null;
                  return (
                    <div className="pt-1 text-xs text-slate-500">
                      <p>Original price: ৳{pricing.originalPrice.toLocaleString("en-BD")}</p>
                      {pricing.productDiscount > 0 && <p>Product discount: −৳{pricing.productDiscount.toLocaleString("en-BD")}</p>}
                      {pricing.offerDiscount > 0 && <p>{pricing.offerLabel ?? "Discount"}: −৳{pricing.offerDiscount.toLocaleString("en-BD")}</p>}
                      <p>Final selling price: ৳{pricing.finalPrice.toLocaleString("en-BD")}</p>
                    </div>
                  );
                })()}
              </div>
              <p className="font-semibold text-slate-900 shrink-0">
                ৳{Number(item.lineTotal).toLocaleString("en-BD")}
              </p>
            </div>
          ))}
        </div>

        <div className="border-t border-border-subtle pt-4 space-y-2 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>৳{Number(order.subtotal).toLocaleString("en-BD")}</span>
          </div>

          {Number(order.discountAmount) > 0 && (
            <div className="flex justify-between text-emerald-600 font-medium">
              <span>Discount</span>
              <span>
                -৳{Number(order.discountAmount).toLocaleString("en-BD")}
              </span>
            </div>
          )}

          <div className="flex justify-between text-slate-600">
            <span>Delivery Charge</span>
            <span>৳{Number(order.deliveryCharge).toLocaleString("en-BD")}</span>
          </div>

          {Number(order.platformFee) > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>{orderFeeLabel(order.feeKind)}</span>
              <span>৳{Number(order.platformFee).toLocaleString("en-BD")}</span>
            </div>
          )}

          <div className="flex justify-between font-extrabold text-lg text-slate-900 border-t border-border-subtle pt-3">
            <span>Total</span>
            <span className="text-primary">
              ৳{Number(order.total).toLocaleString("en-BD")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
