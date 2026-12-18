// Sales channel of an order (backend enum OrderSource). Independent of
// payment method and order status. `null`/missing = origin was never
// recorded (orders created before source tracking) — shown as "Not recorded",
// never guessed.
export const SOURCE_OPTIONS = [
  { value: "BIKUBUY", label: "CartStacks Scale (website)" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "WEBSITE", label: "Other website / marketplace" },
  { value: "OTHER", label: "Other" },
] as const;

export const SOURCE_LABEL: Record<string, string> = Object.fromEntries(
  SOURCE_OPTIONS.map((o) => [o.value, o.label]),
);

export const SOURCE_TAG_COLOR: Record<string, string> = {
  BIKUBUY: "blue",
  FACEBOOK: "geekblue",
  INSTAGRAM: "magenta",
  WHATSAPP: "green",
  TIKTOK: "purple",
  WEBSITE: "orange",
  OTHER: "default",
};

// Platforms that need the admin to type a name.
export const SOURCE_NEEDS_NAME = ["WEBSITE", "OTHER"];

export function sourceDisplayName(o: {
  sourcePlatform?: string | null;
  sourceName?: string | null;
}): string {
  if (!o.sourcePlatform) return "Not recorded";
  const label = SOURCE_LABEL[o.sourcePlatform] ?? o.sourcePlatform;
  if (!o.sourceName) return label;
  // WEBSITE / OTHER: the typed name IS the platform; for the others it is an
  // optional extra (e.g. the page name).
  return SOURCE_NEEDS_NAME.includes(o.sourcePlatform) ? o.sourceName : `${label} · ${o.sourceName}`;
}

// Only ever render an external link when it is a plain http(s) URL.
export function safeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}
