/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Link from "next/link";
import { Skeleton, Empty } from "antd";
import {
  MdShoppingBag,
  MdChevronRight,
  MdCalendarToday,
  MdReceiptLong,
} from "react-icons/md";
import { useRequireCustomerAuth } from "@/hooks/useRequireCustomerAuth";
import { useMyOrders } from "@/hooks/useAccountAuth";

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

export default function MyOrdersPage() {
  const { isChecking } = useRequireCustomerAuth();
  const { data, isLoading, isError, refetch } = useMyOrders({ page: 1, limit: 50 });

  const orders = data?.data?.data ?? data?.data ?? [];

  if (isChecking || isLoading) {
    return (
      <div className="bg-white border border-border-subtle rounded-2xl p-6 shadow-xs space-y-4">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (isError) {
    return <div role="alert" className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
      <p>We couldn’t load your orders.</p>
      <button type="button" className="mt-2 underline" onClick={() => void refetch()}>Try again</button>
    </div>;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border-subtle">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-secondary">
            My Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage and track all your previous purchases
          </p>
        </div>
        <span className="self-start sm:self-auto text-xs font-semibold bg-surface-muted text-slate-700 px-3 py-1 rounded-full">
          Total Orders: {orders.length}
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-border-subtle rounded-2xl p-10 text-center shadow-xs">
          <Empty
            description={
              <div className="space-y-1">
                <p className="text-slate-800 font-medium text-base">
                  No orders placed yet
                </p>
                <p className="text-slate-400 text-xs">
                  Looks like you haven't made any purchases with us.
                </p>
              </div>
            }
          />
        </div>
      ) : (
        <div className="space-y-3.5">
          {orders.map((order: any) => {
            const itemCount = order.items?.length ?? 0;
            const statusStyle = STATUS_STYLING[order.status] ?? {
              bg: "bg-surface-bg text-slate-700 border-border-subtle",
              label: order.status,
            };

            return (
              <Link
                key={order.id}
                href={`/account/orders/${order.id}`}
                className="group block rounded-2xl border border-border-subtle bg-white p-4 shadow-xs transition-[border-color,box-shadow] duration-200 hover:border-primary/30 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Left Column: Icon & Basic Info */}
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="p-3 rounded-xl bg-surface-bg text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-200 shrink-0">
                      <MdShoppingBag size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-base text-slate-900 group-hover:text-primary transition-colors">
                          #{order.orderNumber}
                        </p>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusStyle.bg} border-border-subtle`}
                        >
                          {statusStyle.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-1.5 flex-wrap">
                        <span className="flex items-center gap-1">
                          <MdCalendarToday
                            size={14}
                            className="text-slate-400"
                          />
                          {new Date(order.createdAt).toLocaleDateString(
                            "en-US",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            },
                          )}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MdReceiptLong size={14} className="text-slate-400" />
                          {itemCount} {itemCount === 1 ? "Item" : "Items"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Total Price & Action Button */}
                  <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-3 sm:pt-0 border-border-subtle">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-400">Total Amount</p>
                      <p className="font-bold text-base text-slate-900 mt-0.5">
                        ৳{Number(order.total).toLocaleString("en-BD")}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 text-xs font-semibold text-primary group-hover:translate-x-1 transition-transform duration-200">
                      <span className="hidden sm:inline">Details</span>
                      <MdChevronRight
                        size={22}
                        className="text-slate-400 group-hover:text-primary"
                      />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
