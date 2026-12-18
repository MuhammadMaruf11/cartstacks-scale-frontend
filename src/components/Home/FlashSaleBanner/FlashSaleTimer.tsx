"use client";

import { useEffect, useState } from "react";

interface FlashSaleTimerProps {
  title: string;
  discountType: "PERCENTAGE" | "FLAT" | string;
  discountValue: number | string;
  endsAt: string;
}

function formatRemaining(ms: number) {
  if (ms <= 0) return null;

  const totalSeconds = Math.floor(ms / 1000);

  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export default function FlashSaleTimer({
  title,
  discountType,
  discountValue,
  endsAt,
}: FlashSaleTimerProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);

    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);

  const remaining = now === null ? null : formatRemaining(new Date(endsAt).getTime() - now);

  if (now !== null && !remaining) {
    return null;
  }

  const discountLabel =
    discountType === "PERCENTAGE"
      ? `${discountValue}% OFF`
      : `৳${discountValue} OFF`;

  return (
    <div className="mb-6">
      <div className="rounded-xl bg-primary px-5 py-6 text-white shadow-md md:px-8 md:py-8">
        <div className="flex flex-col items-center justify-between gap-5 md:flex-row">
          <div className="flex items-center gap-2 text-2xl font-bold md:text-3xl">
            <span>🔥</span>

            <span>
              {title} <span className="text-amber-400">— {discountLabel}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 font-mono text-sm md:text-base lg:text-xl">
            {remaining && remaining.days > 0 && <span>{remaining.days}d</span>}

            <span>{remaining ? String(remaining.hours).padStart(2, "0") : "--"}h</span>

            <span>{remaining ? String(remaining.minutes).padStart(2, "0") : "--"}m</span>

            <span>{remaining ? String(remaining.seconds).padStart(2, "0") : "--"}s</span>
          </div>
        </div>
      </div>
    </div>
  );
}
