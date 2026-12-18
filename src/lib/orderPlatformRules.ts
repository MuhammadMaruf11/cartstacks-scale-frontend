// PHASE 11EK - platform rules as the order form shows them. PURE (no React, no imports) so it runs under plain Node tests.
//
// This is a MIRROR of backend/src/modules/orders/platform/order-platform-rules.util.ts. It only decides what the form OFFERS;
// the server enforces every rule again on every request (a disabled option is never a security control).
//
//   R1  A website order stays on the Website platform for ever.
//   R2  A third-party order may move to another third-party platform only while Pending or Confirmed.
//   R3  A third-party order may be converted to Website only while Pending or Confirmed, unpaid, with no payment record and no
//       invoice, after a confirmation (it starts holding Bikubuy stock).
//   R4  Create: Website creates a website order; every other platform creates a third-party order.

export const WEBSITE_PLATFORM = "BIKUBUY";
export const PLATFORM_CHANGE_STATUSES = ["PENDING", "CONFIRMED"] as const;

export interface PlatformOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** Why it is not offered (shown as a hint under the field). */
  reason?: string;
}

export const PLATFORM_LABEL: Record<string, string> = {
  BIKUBUY: "Website (CartStacks Scale store)",
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
  WHATSAPP: "WhatsApp",
  TIKTOK: "TikTok",
  WEBSITE: "Other website / marketplace",
  OTHER: "Other",
};
const ORDER = ["BIKUBUY", "FACEBOOK", "INSTAGRAM", "WHATSAPP", "TIKTOK", "WEBSITE", "OTHER"] as const;

/** Channels whose platform name must be typed (the social ones default to their own name). */
export const PLATFORM_NEEDS_NAME = ["WEBSITE", "OTHER"] as const;
export const needsPlatformName = (channel: string | undefined | null) => (PLATFORM_NEEDS_NAME as readonly string[]).includes(channel ?? "");
export const CHANNEL_DEFAULT_NAME: Record<string, string> = { FACEBOOK: "Facebook", INSTAGRAM: "Instagram", WHATSAPP: "WhatsApp", TIKTOK: "TikTok" };

export const isWebsitePlatform = (channel: string | undefined | null) => channel === WEBSITE_PLATFORM;

export interface EditSubject {
  kind: "WEBSITE" | "THIRD_PARTY";
  status: string;
  paymentStatus: string;
  hasInvoice: boolean;
  paymentCount: number;
  sourcePlatform?: string | null;
}

/** null = the order may be converted to Website now, otherwise the reason. Same wording as the server. */
export function conversionBlocker(o: EditSubject): string | null {
  if (o.kind !== "THIRD_PARTY") return "This order is already a website order";
  if (!(PLATFORM_CHANGE_STATUSES as readonly string[]).includes(o.status)) {
    return `Only while the order is ${PLATFORM_CHANGE_STATUSES.join(" or ")} (this order is ${o.status})`;
  }
  if (o.hasInvoice) return "An invoice has already been issued for this order";
  if (o.paymentStatus !== "UNPAID" || o.paymentCount > 0) return "A payment is already recorded for this order";
  return null;
}

export interface PlatformChoices {
  options: PlatformOption[];
  /** The platform cannot be changed at all (website order, or a third-party order that is past Confirmed). */
  locked: boolean;
  /** Plain-language explanation shown next to the field. */
  hint: string;
}

/** Create: Website, or any third-party channel. */
export function createPlatformChoices(): PlatformChoices {
  return {
    options: ORDER.map((v) => ({ value: v, label: PLATFORM_LABEL[v] })),
    locked: false,
    hint: "Choose Website for an order fulfilled from the store's own stock. Any other platform records an order placed elsewhere; it does not change website stock.",
  };
}

/** Edit: what this order may be moved to (rules R1-R3). */
export function editPlatformChoices(o: EditSubject): PlatformChoices {
  const current = o.sourcePlatform || (o.kind === "WEBSITE" ? WEBSITE_PLATFORM : "OTHER");
  if (o.kind === "WEBSITE") {
    return {
      options: [{ value: current, label: PLATFORM_LABEL[current] ?? "Website (CartStacks Scale store)" }],
      locked: true,
      hint: "A website order always stays on the Website platform and cannot be moved to another platform.",
    };
  }
  const movable = (PLATFORM_CHANGE_STATUSES as readonly string[]).includes(o.status);
  if (!movable) {
    return {
      options: [{ value: current, label: PLATFORM_LABEL[current] ?? current }],
      locked: true,
      hint: `The platform can only be changed while the order is ${PLATFORM_CHANGE_STATUSES.join(" or ")}. This order is ${o.status}.`,
    };
  }
  const blocker = conversionBlocker(o);
  return {
    options: ORDER.map((v) =>
      v === WEBSITE_PLATFORM ? { value: v, label: `${PLATFORM_LABEL[v]} - convert`, disabled: !!blocker, reason: blocker ?? undefined } : { value: v, label: PLATFORM_LABEL[v] },
    ),
    locked: false,
    hint: "You can move this order to another platform, or convert it to a website order. Converting deducts the items from website stock and cannot be undone.",
  };
}

/** The selected platform means a conversion for this order. */
export const isConversion = (o: EditSubject, selected: string | undefined | null) => o.kind === "THIRD_PARTY" && selected === WEBSITE_PLATFORM;
