"use client";

import { useState } from "react";
import { Alert, Collapse, Skeleton } from "antd";
import { useAccountingSummary } from "@/hooks/useAccounting";
import type { Period } from "@/services/accountingService";
import { PeriodFilter } from "./_components/PeriodFilter";
import { StatCard } from "./_components/StatCard";
import { bdt } from "./_components/format";

const FORMULAS = [
  ["Completed sales", "Orders with status Delivered (COMPLETED), placed in the period."],
  ["Booked orders", "All orders in the period except Cancelled, Failed delivery, Returned and Refunded."],
  ["Net sales (goods)", "Product amount − discounts. Delivery charges, platform fees and COD fees are separate lines."],
  ["Collected", "Money recorded as received (Paid / quantified partial payments) in the period."],
  ["Refunded", "Money recorded as returned in the period; the platform-fee and COD-fee parts are shown separately."],
  ["Outstanding", "For orders placed in the period and not cancelled/returned/refunded: order total − money received. A refund never creates a receivable. An order with no recorded payment is outstanding even if Delivered."],
  ["Expenses", "Active (not voided) expenses dated in the period."],
  ["Net cash movement", "Collected − refunded − expenses. A movement of recorded transactions, not a bank balance."],
];

export default function AccountingOverviewPage() {
  const [period, setPeriod] = useState<Period>({});
  const { data, isLoading, isError } = useAccountingSummary(period);

  return (
    <div className="space-y-4">
      <PeriodFilter value={period} onChange={setPeriod} serverPeriod={data?.period} />
      {isError && <Alert type="error" showIcon title="Could not load the accounting summary." />}
      {isLoading || !data ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <>
          <section aria-label="Sales" className="space-y-2">
            <h2 className="admin-section-title">Sales (by order date)</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
              <StatCard label="Completed sales" value={bdt(data.sales.completed.netSales)} hint={`${data.sales.completed.orders} delivered orders · net of discounts`} />
              <StatCard label="Booked orders" value={data.sales.booked.orders} hint={`Order value ${bdt(data.sales.booked.orderValue)}`} />
              <StatCard label="Platform fees" value={bdt(data.platformFees.onCompletedOrders)} hint={`On delivered orders · ${bdt(data.platformFees.refunded)} refunded`} />
              <StatCard label="COD fees" value={bdt(data.codFees.onCompletedOrders)} hint={`On delivered orders · ${bdt(data.codFees.refunded)} refunded`} />
              <StatCard label="Excluded orders" value={data.sales.excluded.orders} hint={`${bdt(data.sales.excluded.orderValue)} cancelled / returned / refunded / failed`} />
            </div>
          </section>

          <section aria-label="Money" className="space-y-2">
            <h2 className="admin-section-title">Money (by date recorded)</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <StatCard label="Collected" value={bdt(data.collections.received)} tone="good" />
              <StatCard label="Refunded" value={bdt(data.collections.refunded)} hint={`Platform fee part ${bdt(data.collections.platformFeeRefunded)} · COD fee part ${bdt(data.collections.codFeeRefunded)}`} />
              <StatCard label="Outstanding" value={bdt(data.outstanding.amount)} tone={data.outstanding.amount > 0 ? "warn" : undefined} hint={`${data.outstanding.orders} orders · COD ${bdt(data.outstanding.codAmount)}`} />
              <StatCard label="Expenses" value={bdt(data.expenses.amount)} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <StatCard label="Net collected (collected − refunded)" value={bdt(data.collections.netCollected)} />
              <StatCard label="Net cash movement (after expenses)" value={bdt(data.netCashMovement)} tone={data.netCashMovement < 0 ? "bad" : undefined} hint="Recorded movement only — not a bank balance" />
            </div>
          </section>

          <Collapse
            size="small"
            items={[
              {
                key: "formulas",
                label: "How these numbers are calculated",
                children: (
                  <dl className="space-y-2 text-sm">
                    {FORMULAS.map(([k, v]) => (
                      <div key={k}>
                        <dt className="font-semibold">{k}</dt>
                        <dd className="text-text-secondary/80">{v}</dd>
                      </div>
                    ))}
                    <p className="text-xs text-text-secondary/70">All days are Asia/Dhaka calendar days; the end date is included.</p>
                  </dl>
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
