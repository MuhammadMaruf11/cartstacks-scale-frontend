/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

import Link from "next/link";
import { Skeleton, Empty } from "antd";
import {
  MdShoppingBag,
  MdPendingActions,
  MdAutorenew,
  MdLocalShipping,
  MdCancel,
  MdArrowForward,
  MdChevronRight,
} from "react-icons/md";
import { useRequireCustomerAuth } from "@/hooks/useRequireCustomerAuth";
import { useMyDashboard } from "@/hooks/useAccountAuth";

const STATUS_STYLING: any = {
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

export default function AccountDashboardPage() {
  const { isChecking } = useRequireCustomerAuth();
  const { data: dashboardData, isLoading: isDashboardLoading, isError: dashboardError, refetch: retryDashboard } = useMyDashboard(
    { enabled: !isChecking },
  );
  const dashboard = dashboardData?.data ?? dashboardData;

  if (isChecking) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-border-subtle space-y-4">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Orders",
      value: dashboard?.totalOrders,
      icon: MdShoppingBag,
      highlight: true,
    },
    {
      label: "Pending",
      value: dashboard?.pendingOrders,
      icon: MdPendingActions,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Processing",
      value: dashboard?.processingOrders,
      icon: MdAutorenew,
      color: "text-secondary bg-blue-50",
    },
    {
      label: "Delivered",
      value: dashboard?.deliveredOrders,
      icon: MdLocalShipping,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Cancelled",
      value: dashboard?.cancelledOrders,
      icon: MdCancel,
      color: "text-rose-600 bg-rose-50",
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header section */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-secondary">
          Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Overview of your orders and account activity
        </p>
      </div>

      {dashboardError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">
          <p>We couldn’t load your account overview.</p>
          <button type="button" className="mt-2 underline" onClick={() => void retryDashboard()}>Try again</button>
        </div>
      )}

      {/* Stat Cards Section */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`relative overflow-hidden rounded-2xl border p-4 transition-colors duration-200 sm:p-5 ${
                card.highlight
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-white text-slate-800 border-border-subtle hover:border-border-subtle shadow-xs"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-medium ${
                    card.highlight ? "text-gray-300" : "text-slate-500"
                  }`}
                >
                  {card.label}
                </span>
                <div
                  className={`p-2 rounded-xl text-lg ${
                    card.highlight
                      ? "bg-white/10 text-white"
                      : (card.color ?? "bg-surface-bg text-slate-600")
                  }`}
                >
                  <Icon />
                </div>
              </div>

              <div className="mt-2">
                {isDashboardLoading ? (
                  <Skeleton.Button active size="small" style={{ width: 60 }} />
                ) : (
                  <p className="text-2xl font-extrabold tracking-tight">
                    {card.value ?? 0}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Orders Section */}
      <div className="rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-border-subtle">
          <div>
            <h2 className="font-semibold text-base sm:text-lg text-slate-900">
              Recent Orders
            </h2>
            <p className="text-xs text-slate-500">
              Your latest purchases and status
            </p>
          </div>
          <Link
            href="/account/orders"
            className="group inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary hover:text-primary/90 transition-colors"
          >
            <span>View all</span>
            <MdArrowForward className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {isDashboardLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-4 border rounded-xl border-border-subtle"
              >
                <Skeleton active paragraph={{ rows: 1 }} />
              </div>
            ))}
          </div>
        ) : !dashboard?.recentOrders || dashboard.recentOrders.length === 0 ? (
          <div className="py-8">
            <Empty
              description={
                <span className="text-slate-500 text-sm">
                  You haven't placed any orders yet
                </span>
              }
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            {(dashboard?.recentOrders ?? []).map((order: any) => {
              const statusStyle = STATUS_STYLING[order.status] ?? {
                bg: "bg-surface-bg text-slate-700 border-border-subtle",
                label: order.status,
              };

              return (
                <Link
                  key={order.id}
                  href={`/account/orders/${order.id}`}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-border-subtle hover:border-border-subtle rounded-xl p-3.5 sm:p-4 hover:bg-gray-50/50 transition-all duration-200"
                >
                  <div className="flex items-center justify-between sm:justify-start gap-3">
                    <div className="p-2.5 rounded-xl bg-gray-100/80 text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-200">
                      <MdShoppingBag size={20} />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-slate-900 group-hover:text-primary">
                        #{order.orderNumber}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {new Date(order.createdAt).toLocaleDateString("en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-50">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${statusStyle.bg} border-border-subtle`}
                    >
                      {statusStyle.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm text-slate-900">
                        ৳{Number(order.total).toLocaleString("en-BD")}
                      </p>
                      <MdChevronRight
                        size={20}
                        className="text-slate-400 group-hover:text-slate-700 transition-transform group-hover:translate-x-0.5 hidden sm:block"
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
