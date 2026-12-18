// Optional start/end window every Homepage section can carry (settings.startAt / settings.endAt, ISO strings).
// Evaluated when the storefront renders, so a boundary is honoured within the page's cache window.

export function parseWhen(v: unknown): number | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

export type ScheduleState = "always" | "live" | "upcoming" | "ended";

export function scheduleState(
  settings: Record<string, any> | undefined, // eslint-disable-line @typescript-eslint/no-explicit-any
  now: number = Date.now(),
): ScheduleState {
  const start = parseWhen(settings?.startAt);
  const end = parseWhen(settings?.endAt);
  if (start === null && end === null) return "always";
  if (start !== null && now < start) return "upcoming";
  if (end !== null && now >= end) return "ended";
  return "live";
}

/** A section with no window, or inside it, may be shown. */
export const isScheduledNow = (settings: Record<string, any> | undefined, now?: number) => // eslint-disable-line @typescript-eslint/no-explicit-any
  scheduleState(settings, now) !== "upcoming" && scheduleState(settings, now) !== "ended";

/** Only http(s) and site-relative links are ever rendered. */
export function safeHref(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const u = v.trim();
  if (!u) return undefined;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  return /^https?:\/\/\S+$/i.test(u) ? u : undefined;
}
