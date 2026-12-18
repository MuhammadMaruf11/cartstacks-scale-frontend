"use client";

import Link from "next/link";
import { useOrderStats, useRecentOrders } from "@/hooks/useDashboard";
import {
  STATUS_TO_LABEL,
  getStatusDisplayLabel,
  PAYMENT_STATUS_LABEL,
} from "../../sales/_components/types/orderStatusMap";
import { formatBDT, formatAdminDate } from "../../utils/format";
import DashCard from "./DashCard";

const STATUS_ORDER = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "READY_TO_SHIP",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
  "FAILED_DELIVERY",
  "RETURNED",
  "REFUNDED",
];

// Soft badge tones from the brand palette; no status is conveyed by colour alone
// (the label is always printed).
const TONE: Record<string, string> = {
  COMPLETED: "bg-tertiary/10 text-tertiary",
  CANCELLED: "bg-badge-discount/10 text-badge-discount",
  FAILED_DELIVERY: "bg-badge-discount/10 text-badge-discount",
  REFUNDED: "bg-secondary/10 text-secondary",
  RETURNED: "bg-secondary/10 text-secondary",
  PENDING: "bg-primary/10 text-primary",
};
const tone = (s: string) => TONE[s] ?? "bg-surface-muted text-text-secondary";

export function OrderStatusBreakdown() {
  const q = useOrderStats();
  const stats: Record<string, number> = q.data?.data ?? q.data ?? {};
  const rows = STATUS_ORDER.filter((s) => s in stats);
  const total = rows.reduce((n, s) => n + (Number(stats[s]) || 0), 0);

  return (
    <DashCard
      title="Orders by status"
      loading={q.isLoading}
      error={q.isError}
      onRetry={() => q.refetch()}
      empty={rows.length === 0 || total === 0}
      emptyText="No orders yet."
    >
      <ul className="divide-y divide-border-subtle">
        {rows.map((s) => (
          <li key={s}>
            <Link
              href={`/admin/sales/orders/${STATUS_TO_LABEL[s]}`}
              className="flex items-center justify-between gap-3 py-2 text-sm hover:text-primary"
            >
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone(s)}`}>
                {getStatusDisplayLabel(STATUS_TO_LABEL[s])}
              </span>
              <span className="font-semibold text-text-secondary">{Number(stats[s]) || 0}</span>
            </Link>
          </li>
        ))}
      </ul>
    </DashCard>
  );
}

interface RecentOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  status: string;
  paymentStatus?: string;
  total: number | string;
  createdAt: string;
}

export function RecentOrders() {
  const q = useRecentOrders(8);
  const orders: RecentOrder[] = q.data?.data ?? q.data ?? [];

  return (
    <DashCard
      title="Recent orders"
      action={
        <Link href="/admin/sales/orders" className="shrink-0 text-sm text-primary hover:underline">
          View all
        </Link>
      }
      loading={q.isLoading}
      error={q.isError}
      onRetry={() => q.refetch()}
      empty={!Array.isArray(orders) || orders.length === 0}
      emptyText="No orders yet."
      rows={4}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-xs uppercase tracking-wide text-text-muted">
              <th className="py-2 pr-3 font-semibold">Order</th>
              <th className="py-2 pr-3 font-semibold">Customer</th>
              <th className="py-2 pr-3 font-semibold">Status</th>
              <th className="py-2 pr-3 font-semibold">Payment</th>
              <th className="py-2 pr-3 text-right font-semibold">Total</th>
              <th className="py-2 font-semibold">Date</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-border-subtle last:border-0 hover:bg-surface-bg">
                <td className="py-2.5 pr-3">
                  <Link href={`/admin/sales/orders/${o.id}`} className="font-medium text-primary hover:underline">
                    {o.orderNumber}
                  </Link>
                </td>
                <td className="max-w-40 truncate py-2.5 pr-3 text-text-secondary">{o.customerName}</td>
                <td className="py-2.5 pr-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone(o.status)}`}>
                    {getStatusDisplayLabel(STATUS_TO_LABEL[o.status] ?? String(o.status).toLowerCase())}
                  </span>
                </td>
                <td className="py-2.5 pr-3 text-text-muted">
                  {o.paymentStatus ? (PAYMENT_STATUS_LABEL[o.paymentStatus] ?? o.paymentStatus) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right font-medium text-text-secondary">{formatBDT(o.total)}</td>
                <td className="whitespace-nowrap py-2.5 text-text-muted">{formatAdminDate(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashCard>
  );
}
