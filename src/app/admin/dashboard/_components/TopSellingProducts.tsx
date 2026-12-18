"use client";

import { useTopSellingProducts } from "@/hooks/useDashboard";
import { formatBDT, formatNumber } from "../../utils/format";
import DashCard from "./DashCard";

export default function TopSellingProducts() {
  const q = useTopSellingProducts(5);
  const products: {
    productId: string;
    name: string;
    totalSold: number;
    revenue: number;
  }[] = q.data?.data ?? q.data ?? [];

  return (
    <DashCard
      title="Top selling products"
      loading={q.isLoading}
      error={q.isError}
      onRetry={() => q.refetch()}
      empty={!Array.isArray(products) || products.length === 0}
      emptyText="No sales yet."
    >
      <ul className="space-y-2">
        {products.map((p) => (
          <li
            key={p.productId}
            className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface-bg p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-text-secondary">{p.name}</p>
              <p className="text-xs text-text-muted">{formatNumber(p.totalSold)} units sold</p>
            </div>
            <span className="shrink-0 font-bold text-tertiary">{formatBDT(p.revenue)}</span>
          </li>
        ))}
      </ul>
    </DashCard>
  );
}
