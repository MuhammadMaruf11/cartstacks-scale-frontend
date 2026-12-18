"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SCROLL_VISIBILITY,
  initialScrollVisibility,
  nextScrollVisibility,
  type ScrollVisibilityConfig,
  type ScrollVisibilityState,
} from "@/lib/scrollVisibility";

// Mini Phase 09 - show/hide a fixed mobile bar from scroll direction (hide on scroll down, show on scroll up).
// - ONE passive window scroll listener, coalesced to one run per animation frame, attached ONLY while the viewport
//   matches `mediaQuery` (mobile). On desktop nothing is attached and the bar stays visible.
// - `resetKey` (e.g. the pathname) re-syncs to "visible" when the route changes.
// - Also re-syncs on `pageshow` (back/forward cache restore).
// - While an editable field has focus the bar is hidden so it can't sit between the keyboard and the form.
// - Every listener / frame / media-query subscription is removed on cleanup.
export const MOBILE_MEDIA_QUERY = "(max-width: 767.98px)";

const isEditable = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return !["button", "submit", "reset", "checkbox", "radio", "range", "color", "file", "image"].includes(el.type);
  return false;
};

export function useHideOnScroll(
  opts: { enabled?: boolean; mediaQuery?: string; resetKey?: string; config?: Partial<ScrollVisibilityConfig> } = {},
): boolean {
  const { enabled = true, mediaQuery = MOBILE_MEDIA_QUERY, resetKey, config } = opts;
  const { threshold, topOffset, minScrollRange, jumpFactor } = { ...DEFAULT_SCROLL_VISIBILITY, ...config };
  const [scrollVisible, setScrollVisible] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const cfg: ScrollVisibilityConfig = { threshold, topOffset, minScrollRange, jumpFactor };
    const mq = window.matchMedia(mediaQuery);
    let detach: (() => void) | null = null;

    const attach = () => {
      if (detach) return;
      const sample = () => ({
        y: window.scrollY,
        maxY: document.documentElement.scrollHeight - window.innerHeight,
        viewportH: window.innerHeight,
      });
      let state: ScrollVisibilityState = initialScrollVisibility(window.scrollY);
      let frame = 0;
      let resync = false;

      const run = () => {
        frame = 0;
        if (resync) {
          resync = false;
          state = initialScrollVisibility(Math.min(Math.max(window.scrollY, 0), Math.max(0, sample().maxY)));
          setScrollVisible(true);
          return;
        }
        const next = nextScrollVisibility(state, sample(), cfg);
        if (next === state) return;
        const flipped = next.visible !== state.visible;
        state = next;
        if (flipped) setScrollVisible(next.visible);
      };
      const schedule = () => {
        if (!frame) frame = window.requestAnimationFrame(run);
      };
      const onScroll = () => schedule();
      const onPageShow = () => {
        resync = true;
        schedule();
      };
      const onFocusIn = (e: FocusEvent) => {
        if (isEditable(e.target)) setEditing(true);
      };
      const onFocusOut = (e: FocusEvent) => {
        if (!isEditable(e.relatedTarget)) setEditing(false);
      };

      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("pageshow", onPageShow);
      document.addEventListener("focusin", onFocusIn);
      document.addEventListener("focusout", onFocusOut);
      // Route change / (re)attach: start from a known-good visible state, read the real position next frame.
      onPageShow();

      detach = () => {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("pageshow", onPageShow);
        document.removeEventListener("focusin", onFocusIn);
        document.removeEventListener("focusout", onFocusOut);
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        detach = null;
      };
    };

    const onMediaChange = () => {
      if (mq.matches) {
        attach();
      } else {
        detach?.();
        // Left the mobile layout (rotate / resize): the bar must be in its default state again.
        setScrollVisible(true);
        setEditing(false);
      }
    };

    if (mq.matches) attach();
    mq.addEventListener("change", onMediaChange);
    return () => {
      mq.removeEventListener("change", onMediaChange);
      detach?.();
    };
  }, [enabled, mediaQuery, resetKey, threshold, topOffset, minScrollRange, jumpFactor]);

  return scrollVisible && !editing;
}
