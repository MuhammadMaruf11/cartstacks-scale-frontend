/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Skeleton, Empty } from "antd";
import toast from "react-hot-toast";
import { MdLocalOffer, MdContentCopy } from "react-icons/md";
import { useRequireCustomerAuth } from "@/hooks/useRequireCustomerAuth";
import { useMyCoupons } from "@/hooks/useAccountAuth";

const STATUS_STYLING: Record<string, { bg: string; label: string }> = {
  ACTIVE: { bg: "bg-emerald-50 text-emerald-700", label: "Available" },
  USED: { bg: "bg-slate-100 text-slate-600", label: "Used" },
  EXPIRED: { bg: "bg-rose-50 text-rose-700", label: "Expired" },
  UPCOMING: { bg: "bg-amber-50 text-amber-700", label: "Not active yet" },
  INACTIVE: { bg: "bg-slate-100 text-slate-600", label: "Inactive" },
};

const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;

// Value text comes straight from the stored coupon fields — the same ones the
// backend applies at checkout (delivery coupons: discountValue = Dhaka,
// outsideZoneDiscountValue = outside Dhaka).
function describeValue(c: any): string {
  const pct = c.discountType === "PERCENTAGE";
  const fmt = (v: number | string) => (pct ? `${Number(v)}%` : `৳${Number(v)}`);
  if (c.discountScope === "DELIVERY") {
    const dhaka = `${fmt(c.discountValue)} off delivery in Dhaka`;
    return c.outsideZoneDiscountValue != null
      ? `${dhaka}, ${fmt(c.outsideZoneDiscountValue)} off outside Dhaka`
      : dhaka;
  }
  return `${fmt(c.discountValue)} off your order`;
}

export default function MyCouponsPage() {
  const { isChecking } = useRequireCustomerAuth();
  const { data, isLoading, isError } = useMyCoupons({ enabled: !isChecking });
  const [copied, setCopied] = useState<string | null>(null);
  const coupons: any[] = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];

  if (isChecking || isLoading) {
    return (
      <div className="bg-white border border-border-subtle rounded-2xl p-6 shadow-xs space-y-4">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      toast.success("Coupon code copied");
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error("Could not copy — please select the code manually");
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="pb-2 border-b border-border-subtle">
        <h1 className="text-2xl font-bold tracking-tight text-secondary">My Coupons</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Coupons earned from your orders. Apply them at checkout.
        </p>
      </div>

      {isError ? (
        <div className="bg-white border border-border-subtle rounded-2xl p-10 text-center text-sm text-slate-500">
          Could not load your coupons. Please try again later.
        </div>
      ) : coupons.length === 0 ? (
        <div className="bg-white border border-border-subtle rounded-2xl p-10 text-center shadow-xs">
          <Empty description="No coupons yet. Place an order to earn one." />
        </div>
      ) : (
        <div className="space-y-3.5">
          {coupons.map((c) => {
            const st = STATUS_STYLING[c.status] ?? STATUS_STYLING.INACTIVE;
            const usable = c.status === "ACTIVE";
            return (
              <div
                key={c.id}
                className={`rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-5 ${usable ? "" : "opacity-70"}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="p-3 rounded-xl bg-surface-bg text-primary shrink-0">
                      <MdLocalOffer size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-mono font-semibold text-base text-slate-900">{c.code}</p>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.bg}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 mt-1">{describeValue(c)}</p>
                      <ul className="text-xs text-slate-500 mt-1.5 space-y-0.5">
                        {c.minOrderValue != null && Number(c.minOrderValue) > 0 && (
                          <li>Minimum order ৳{Number(c.minOrderValue)}</li>
                        )}
                        {c.maxUses != null && (
                          <li>
                            {c.usedCount >= c.maxUses ? "Already used" : "Single use"}
                          </li>
                        )}
                        {fmtDate(c.startsAt) && <li>Valid from {fmtDate(c.startsAt)}</li>}
                        {fmtDate(c.expiresAt) && (
                          <li>{c.status === "EXPIRED" ? "Expired" : "Valid until"} {fmtDate(c.expiresAt)}</li>
                        )}
                        <li>Valid only with the phone number used on your order</li>
                        {c.sourceOrderNumber && <li>Earned from order #{c.sourceOrderNumber}</li>}
                      </ul>
                    </div>
                  </div>
                  {usable && (
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copy(c.code)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-border-subtle hover:bg-surface-bg"
                      >
                        <MdContentCopy size={14} /> {copied === c.code ? "Copied" : "Copy"}
                      </button>
                      <Link
                        href="/checkout"
                        className="text-xs font-semibold px-3 py-2 rounded-lg bg-primary text-white"
                      >
                        Use at checkout
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
