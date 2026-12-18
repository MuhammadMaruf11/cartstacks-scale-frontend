// Tab model for the product page's bottom section (pure: no React, so it can be unit-tested).

export type ProductTabId = "description" | "shipping" | "faq" | "questions" | "reviews";

export const PRODUCT_TABS: readonly { id: ProductTabId; label: string; hash: string }[] = [
  { id: "description", label: "Description & Details", hash: "description" },
  { id: "shipping", label: "Shipping & Returns Policy", hash: "shipping" },
  { id: "faq", label: "FAQ & Specifications", hash: "faq" },
  { id: "questions", label: "Customer Questions", hash: "questions" },
  { id: "reviews", label: "Customer Reviews", hash: "reviews" },
];

export const DEFAULT_PRODUCT_TAB: ProductTabId = "description";

/** `#questions` -> "questions". Unknown / empty hashes return null (the page keeps its default tab). */
export function tabFromHash(hash: string | null | undefined): ProductTabId | null {
  const h = (hash ?? "").replace(/^#/, "").trim().toLowerCase();
  return PRODUCT_TABS.find((t) => t.hash === h)?.id ?? null;
}

export const tabDomId = (base: string, id: ProductTabId) => `${base}-tab-${id}`;
export const panelDomId = (base: string, id: ProductTabId) => `${base}-panel-${id}`;

/**
 * WAI-ARIA tabs keyboard model (automatic activation): Left/Right wrap around, Home/End jump to the ends.
 * Returns the index to move to, or null when the key is not a tab-navigation key.
 */
export function nextTabIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
