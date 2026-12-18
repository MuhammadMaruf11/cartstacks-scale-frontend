"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

// HH : MM : SS boxes from the design, driven by the REAL flash sale end time
// (FlashSale.endsAt). Renders nothing once the sale has ended. The clock only
// starts after mount so server and client markup match.
export default function FlashSaleCountdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const end = new Date(endsAt).getTime();
  if (Number.isNaN(end)) return null;

  const ms = now === null ? null : end - now;
  if (ms !== null && ms <= 0) return null;

  const total = ms === null ? 0 : Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const ready = ms !== null;

  return (
    <div
      className="ml-1 flex items-center gap-1 text-[11px] text-white"
      role="timer"
      aria-label="Time left in flash sale"
    >
      {days > 0 && (
        <span className="rounded bg-text-primary px-1.5 py-0.5 font-bold">
          {days}d
        </span>
      )}
      <span className="rounded bg-text-primary px-1.5 py-0.5 font-bold">
        {ready ? pad(hours) : "--"}
      </span>
      <span className="font-bold text-primary">:</span>
      <span className="rounded bg-text-primary px-1.5 py-0.5 font-bold">
        {ready ? pad(minutes) : "--"}
      </span>
      <span className="font-bold text-primary">:</span>
      <span className="rounded bg-primary px-1.5 py-0.5 font-bold">
        {ready ? pad(seconds) : "--"}
      </span>
    </div>
  );
}
