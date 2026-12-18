"use client";

import { useState } from "react";

const STAR = "M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";

function Star({ fill, size }: { fill: number; size: number }) {
  // fill: 0..1 (partial stars for averages)
  return (
    <span className="relative inline-block" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0 text-gray-300" fill="currentColor">
        <path d={STAR} />
      </svg>
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.round(fill * 100)}%` }}>
        <svg viewBox="0 0 24 24" width={size} height={size} className="text-amber-400" fill="currentColor">
          <path d={STAR} />
        </svg>
      </span>
    </span>
  );
}

/** Read-only stars (supports fractional averages). */
export function StarRating({ value, size = 16, className = "" }: { value: number; size?: number; className?: string }) {
  const v = Math.max(0, Math.min(5, value || 0));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`${v.toFixed(1)} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} size={size} fill={Math.max(0, Math.min(1, v - i))} />
      ))}
    </span>
  );
}

/** Accessible 1–5 picker (radio group; arrow keys move the value). */
export function StarInput({
  value,
  onChange,
  disabled,
  size = 28,
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  size?: number;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          disabled={disabled}
          tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              onChange(Math.min(5, (value || 0) + 1));
            } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              onChange(Math.max(1, (value || 2) - 1));
            }
          }}
          className="rounded p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-black disabled:opacity-50"
        >
          <Star size={size} fill={n <= shown ? 1 : 0} />
        </button>
      ))}
    </div>
  );
}
