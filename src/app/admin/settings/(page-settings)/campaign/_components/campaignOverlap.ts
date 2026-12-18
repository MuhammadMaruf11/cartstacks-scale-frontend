// PHASE 06C — pure helpers for the campaign overlap warning (no React / antd, so they can be tested directly).
// The server reports overlaps as an advisory list; nothing here blocks saving.

export type OverlapRef = { id?: string; name?: string | null };

/** Clean list of overlapping campaign names (blank names dropped). */
export function overlapNames(overlaps: unknown): string[] {
  if (!Array.isArray(overlaps)) return [];
  return (overlaps as OverlapRef[])
    .map((o) => (typeof o?.name === "string" ? o.name.trim() : ""))
    .filter(Boolean);
}

/** Short text for the list badge, or null when there is no overlap. */
export function overlapBadgeText(overlaps: unknown): string | null {
  const n = overlapNames(overlaps);
  if (n.length === 0) return null;
  return n.length === 1 ? "Overlaps 1 campaign" : `Overlaps ${n.length} campaigns`;
}

/** Tooltip / toast detail: which campaigns it overlaps and what that means for the storefront. */
export function overlapDetail(overlaps: unknown): string | null {
  const n = overlapNames(overlaps);
  if (n.length === 0) return null;
  const shown = n.slice(0, 3).map((x) => `"${x}"`).join(", ") + (n.length > 3 ? ` and ${n.length - 3} more` : "");
  return `Runs at the same time as ${shown}. The storefront campaign page shows only one campaign at a time, while product prices use the lowest campaign price. Adjust the dates or switch one off if this is not intended.`;
}

/** Warning toast shown after a successful save, or null when there is nothing to warn about. */
export function overlapSaveWarning(name: string | undefined, overlaps: unknown): string | null {
  const d = overlapDetail(overlaps);
  if (!d) return null;
  const label = name?.trim() ? `"${name.trim()}"` : "This campaign";
  return `${label} was saved. ${d}`;
}
