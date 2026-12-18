"use client";

import Link from "next/link";
import { useLowStockAlerts } from "@/hooks/useDashboard";
import DashCard from "./DashCard";

export default function StockAlerts() {
  const q = useLowStockAlerts(5);
  const alerts: {
    inventoryId: string;
    productName: string;
    variant?: string;
    stockLeft: number;
  }[] = q.data?.data ?? q.data ?? [];

  return (
    <DashCard
      title="Low stock alerts"
      action={
        <Link href="/admin/inventory/stock" className="shrink-0 text-sm text-primary hover:underline">
          View stock
        </Link>
      }
      loading={q.isLoading}
      error={q.isError}
      onRetry={() => q.refetch()}
      empty={!Array.isArray(alerts) || alerts.length === 0}
      emptyText="No low-stock items."
    >
      <ul className="space-y-2">
        {alerts.map((a) => (
          <li
            key={a.inventoryId}
            className="flex items-center justify-between gap-3 rounded-lg border border-badge-discount/20 bg-badge-discount/5 p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-text-secondary">
                {a.productName}
                {a.variant ? ` (${a.variant})` : ""}
              </p>
              <p className="text-sm text-badge-discount">Only {a.stockLeft} left in stock</p>
            </div>
            <Link
              href="/admin/inventory/stock"
              className="shrink-0 rounded-lg border border-border-subtle bg-white px-3 py-1 text-sm font-medium text-text-secondary hover:bg-surface-muted"
            >
              Restock
            </Link>
          </li>
        ))}
      </ul>
    </DashCard>
  );
}
