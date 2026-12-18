"use client";

import { useEffect } from "react";
import useAnalyticsConsent from "@/hooks/useAnalyticsConsent";
import { trackProductEvent } from "@/lib/productEventTracker";

// MINI PHASE 14B - one VIEW event when a product's details page is really shown. The hook re-runs only when the product (or the
// consent decision) changes, never on rerenders; React strict-mode double effects and a re-grant of consent are absorbed by the
// tracker's in-memory guard (30 min per session+product), and the server de-duplicates again.
export default function useTrackProductView(productId?: string | null) {
  const allowed = useAnalyticsConsent();
  useEffect(() => {
    if (!productId || !allowed) return;
    // Wait until the tab is actually visible (a background tab opened from a link is not a view yet).
    const send = () => trackProductEvent({ type: "VIEW", productId }, allowed);
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      const onVisible = () => {
        if (document.visibilityState === "visible") {
          document.removeEventListener("visibilitychange", onVisible);
          send();
        }
      };
      document.addEventListener("visibilitychange", onVisible);
      return () => document.removeEventListener("visibilitychange", onVisible);
    }
    send();
  }, [productId, allowed]);
}
