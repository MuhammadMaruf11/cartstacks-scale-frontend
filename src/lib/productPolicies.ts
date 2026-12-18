// Which store policy text the product page's "Shipping & Returns Policy" tab shows.
//
// The text itself is managed by admins in Settings > Policy setup (the existing Policy records, keyed by `type`).
// Nothing here invents shipping or return terms: it only chooses between what an admin has published.
//   1. a policy keyed `shipping-returns`  -> shown as the whole tab
//   2. otherwise `shipping` and/or the existing `refund` policy (also accepted: `returns`) -> shown as two sections
//   3. otherwise nothing is published yet
// `null` input = the policies could not be loaded (a backend failure), which is reported differently from
// "nothing published" so a temporary outage is never presented as a missing policy.

export const SHIPPING_RETURNS_KEYS = ["shipping-returns"] as const;
export const SHIPPING_KEYS = ["shipping"] as const;
export const RETURNS_KEYS = ["returns", "refund"] as const;

/** The admin form takes a free-text key, so be forgiving about case, spaces and underscores. */
export const normalizePolicyKey = (key: unknown): string =>
  typeof key === "string" ? key.trim().toLowerCase().replace(/[\s_]+/g, "-") : "";

/** True when the rich-text HTML contains something a visitor can read (an empty editor saves "<p><br></p>"). */
export function htmlHasText(html: unknown): boolean {
  if (typeof html !== "string") return false;
  const withoutTags = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<[^>]*>/g, " ");
  const text = withoutTags.replace(/&nbsp;|&#160;/gi, " ").replace(/\s+/g, " ").trim();
  return text.length > 0 || /<(img|iframe|video|table)\b/i.test(html);
}

/** Accepts the several shapes the public policies list can arrive in (raw array, {data}, {data:{data}}). */
export function toPolicyArray(raw: unknown): { type: string; content: string }[] | null {
  const r = raw as { data?: unknown } | unknown[] | null | undefined;
  const candidate = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : Array.isArray((r?.data as { data?: unknown })?.data) ? (r?.data as { data: unknown[] }).data : null;
  if (!candidate) return null;
  return (candidate as { type?: unknown; content?: unknown }[])
    .filter((p) => p && typeof p.type === "string" && typeof p.content === "string")
    .map((p) => ({ type: p.type as string, content: p.content as string }));
}

export type ShippingReturnsContent =
  | { mode: "combined"; html: string }
  | { mode: "split"; shippingHtml: string | null; returnsHtml: string | null; hasRefundPage: boolean }
  | { mode: "none" }
  | { mode: "unavailable" };

export function pickShippingReturns(raw: unknown): ShippingReturnsContent {
  const policies = toPolicyArray(raw);
  if (!policies) return { mode: "unavailable" };
  const find = (keys: readonly string[]) => {
    for (const k of keys) {
      const p = policies.find((x) => normalizePolicyKey(x.type) === k && htmlHasText(x.content));
      if (p) return p;
    }
    return null;
  };
  const combined = find(SHIPPING_RETURNS_KEYS);
  if (combined) return { mode: "combined", html: combined.content };
  const shipping = find(SHIPPING_KEYS);
  const returns = find(RETURNS_KEYS);
  if (!shipping && !returns) return { mode: "none" };
  return {
    mode: "split",
    shippingHtml: shipping?.content ?? null,
    returnsHtml: returns?.content ?? null,
    // /refund renders the `refund` policy only, so only link to it when that policy is what is shown
    hasRefundPage: !!returns && normalizePolicyKey(returns.type) === "refund",
  };
}
