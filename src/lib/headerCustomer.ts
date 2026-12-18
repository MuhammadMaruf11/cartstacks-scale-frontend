// MINI PHASE 00E3: what the storefront header shows for the logged-in customer. Pure (no React), unit-tested with plain node.
// Input is the already-cached ["account","profile"] response (the same one the Profile Settings page uses) - no extra request.

export const HEADER_ACCOUNT_FALLBACK_LABEL = "My Account";

export interface HeaderCustomerView {
  /** Customer's own name, or "My Account" when it is unavailable. */
  label: string;
  /** True when `label` is the customer's real name. */
  hasName: boolean;
  /** Profile image URL, or null (-> default avatar). */
  image: string | null;
}

type Profile = { id?: unknown; name?: unknown; image?: unknown };

const unwrap = (res: unknown): Profile | null => {
  const o = res as { data?: unknown } | null | undefined;
  const inner = o && typeof o === "object" && "data" in o && o.data && typeof o.data === "object" ? o.data : res;
  return inner && typeof inner === "object" ? (inner as Profile) : null;
};

/**
 * `customerId` is the `sub` of the current session token. The profile query key is not per customer, so a profile cached
 * for a previously logged-in customer must never be shown to the next one: when both ids are known and differ, the
 * header falls back to the generic label and avatar until the right profile loads.
 */
export function headerCustomerView(profileRes: unknown, customerId?: string | null): HeaderCustomerView {
  const p = unwrap(profileRes);
  const stale = !!p && typeof p.id === "string" && !!customerId && p.id !== customerId;
  if (!p || stale) return { label: HEADER_ACCOUNT_FALLBACK_LABEL, hasName: false, image: null };
  const name = typeof p.name === "string" ? p.name.replace(/\s+/g, " ").trim() : "";
  const image = typeof p.image === "string" && /^https?:\/\//i.test(p.image.trim()) ? p.image.trim() : null;
  return { label: name || HEADER_ACCOUNT_FALLBACK_LABEL, hasName: !!name, image };
}
