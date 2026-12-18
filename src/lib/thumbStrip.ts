// Scroll maths for the product gallery's thumbnail carousel (pure: no React, no DOM), so it can be unit-tested.
// The strip scrolls sideways; these helpers decide when the arrows show, where an arrow click goes, and where the
// strip must scroll so the selected thumbnail is never hidden off-screen.

const EPS = 4; // sub-pixel / rounding tolerance

export interface StripMetrics {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}

/** Which arrows are useful: there is hidden content to the left / to the right. */
export function edgeState({ scrollLeft, clientWidth, scrollWidth }: StripMetrics): { prev: boolean; next: boolean } {
  return {
    prev: scrollLeft > EPS,
    next: scrollLeft + clientWidth < scrollWidth - EPS,
  };
}

/** Target scrollLeft for an arrow click: about one visible "page" (80% of the strip), clamped to the content. */
export function pageScrollLeft(direction: -1 | 1, { scrollLeft, clientWidth, scrollWidth }: StripMetrics): number {
  const max = Math.max(0, scrollWidth - clientWidth);
  const target = scrollLeft + direction * Math.max(1, Math.round(clientWidth * 0.8));
  return Math.min(max, Math.max(0, target));
}

/**
 * scrollLeft that brings a thumbnail fully into view with a little breathing room (so the neighbour is visible and
 * the visitor can tell there is more), or null when it is already comfortably visible.
 */
export function revealScrollLeft(
  item: { offsetLeft: number; offsetWidth: number },
  { scrollLeft, clientWidth, scrollWidth }: StripMetrics,
  margin = 24,
): number | null {
  const max = Math.max(0, scrollWidth - clientWidth);
  const left = item.offsetLeft;
  const right = item.offsetLeft + item.offsetWidth;
  let target: number | null = null;
  if (left - margin < scrollLeft) target = left - margin;
  else if (right + margin > scrollLeft + clientWidth) target = right + margin - clientWidth;
  if (target === null) return null;
  const clamped = Math.min(max, Math.max(0, target));
  return Math.abs(clamped - scrollLeft) <= 1 ? null : clamped;
}
