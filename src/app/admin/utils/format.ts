// Shared admin formatting — one place for BD currency and date display so
// the dashboard and management pages agree. Display only; never used in
// any calculation.
const bdt = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 });

const num = (v: unknown) => (v === null || v === undefined || v === "" ? NaN : Number(v));

export function formatBDT(value: unknown): string {
  const n = num(value);
  if (!Number.isFinite(n)) return "—";
  return `৳${bdt.format(Math.round(n))}`;
}

export function formatNumber(value: unknown): string {
  const n = num(value);
  return Number.isFinite(n) ? bdt.format(n) : "—";
}

export function formatAdminDate(value: unknown, withTime = false): string {
  if (!value) return "—";
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
