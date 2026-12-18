"use client";

import { useTopViewedProducts } from "@/hooks/useDashboard";
import { formatNumber } from "../../utils/format";
import DashCard from "./DashCard";

// The schema logs page views, not clicks, so this reports real views plus a
// genuine view-to-order rate rather than an impressions/clicks split.
export default function ProductEngagement() {
  const q = useTopViewedProducts(5);
  const products: {
    productId: string;
    productName: string;
    views: number;
    orders: number;
    conversionRate: number;
  }[] = q.data?.data ?? q.data ?? [];

  return (
    <DashCard
      title="Product views & orders"
      hint="Product page views and how often they resulted in an order"
      loading={q.isLoading}
      error={q.isError}
      onRetry={() => q.refetch()}
      empty={!Array.isArray(products) || products.length === 0}
      emptyText="No product views recorded yet."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-xs uppercase tracking-wide text-text-muted">
              <th className="py-2 pr-3 font-semibold">Product</th>
              <th className="py-2 pr-3 text-right font-semibold">Views</th>
              <th className="py-2 pr-3 text-right font-semibold">Orders</th>
              <th className="py-2 text-right font-semibold">View-to-order</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.productId} className="border-b border-border-subtle last:border-0">
                <td className="max-w-48 truncate py-2.5 pr-3 font-medium text-text-secondary">{p.productName}</td>
                <td className="py-2.5 pr-3 text-right text-text-muted">{formatNumber(p.views)}</td>
                <td className="py-2.5 pr-3 text-right text-text-muted">{formatNumber(p.orders)}</td>
                <td className="py-2.5 text-right font-semibold text-text-secondary">{p.conversionRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashCard>
  );
}
