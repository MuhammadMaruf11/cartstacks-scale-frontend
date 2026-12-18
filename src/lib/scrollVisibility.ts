// Mini Phase 09 - pure decision logic for the "Facebook-style" mobile bottom nav.
// No DOM access here: the hook (src/hooks/useHideOnScroll.ts) feeds it scroll positions, tests feed it numbers.

export interface ScrollVisibilityConfig {
  /** Px of travel in ONE direction needed before the visibility flips. Ignores jitter / tiny movements. */
  threshold: number;
  /** At or above this scroll offset the nav is always visible ("top of page"). */
  topOffset: number;
  /** If the page can scroll less than this many px in total, the nav is always visible (short pages). */
  minScrollRange: number;
  /** A single-frame jump larger than viewportHeight * jumpFactor is treated as programmatic (anchor, scroll restoration,
   *  back-to-top button) rather than a user swipe: the nav is shown and the travel counter reset. */
  jumpFactor: number;
}

export const DEFAULT_SCROLL_VISIBILITY: ScrollVisibilityConfig = {
  threshold: 12,
  topOffset: 16,
  minScrollRange: 80,
  jumpFactor: 1.5,
};

export interface ScrollVisibilityState {
  visible: boolean;
  /** Last (clamped) scroll offset that was processed. */
  lastY: number;
  /** Signed px travelled since the last direction change or visibility flip. */
  travel: number;
}

export interface ScrollSample {
  /** window.scrollY */
  y: number;
  /** Largest valid scroll offset: scrollHeight - viewport height. */
  maxY: number;
  /** Viewport height (px). */
  viewportH: number;
}

export const initialScrollVisibility = (y = 0): ScrollVisibilityState => ({ visible: true, lastY: Math.max(0, y), travel: 0 });

/** Returns the SAME object when nothing changed so callers can cheaply skip work (`next === prev`). */
export function nextScrollVisibility(
  state: ScrollVisibilityState,
  sample: ScrollSample,
  cfg: ScrollVisibilityConfig = DEFAULT_SCROLL_VISIBILITY,
): ScrollVisibilityState {
  const maxY = Math.max(0, sample.maxY);
  // iOS rubber-banding reports y < 0 or y > maxY; clamping stops the bounce from looking like a direction change.
  const y = Math.min(Math.max(sample.y, 0), maxY);

  const show = (): ScrollVisibilityState =>
    state.visible && state.lastY === y && state.travel === 0 ? state : { visible: true, lastY: y, travel: 0 };

  if (maxY < cfg.minScrollRange) return show(); // short page: nothing meaningful to scroll past
  if (y <= cfg.topOffset) return show(); // top of page

  const delta = y - state.lastY;
  if (delta === 0) return state;
  if (Math.abs(delta) > Math.max(1, sample.viewportH) * cfg.jumpFactor) return show(); // programmatic jump

  // Keep accumulating in the same direction; a direction change starts a fresh count.
  const travel = Math.sign(delta) === Math.sign(state.travel) ? state.travel + delta : delta;
  let visible = state.visible;
  if (travel >= cfg.threshold) visible = false; // scrolling down
  else if (travel <= -cfg.threshold) visible = true; // scrolling up
  return { visible, lastY: y, travel: visible !== state.visible ? 0 : travel };
}
