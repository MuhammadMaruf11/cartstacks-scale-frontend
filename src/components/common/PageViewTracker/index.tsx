"use client";

import { useEffect } from "react";
import usePageViewTracker from "@/hooks/usePageViewTracker";
import useAnalyticsConsent from "@/hooks/useAnalyticsConsent";
import { setProductEventsAllowed } from "@/lib/productEventTracker";

// Renders nothing — just runs the tracking hook. Kept as its own client
// component so the (pages) layout above it can stay a server component.
export default function PageViewTracker() {
  usePageViewTracker();
  // MINI PHASE 14B - hands the SAME consent decision to the product-event beacon (view / click / add-to-cart), which is
  // called from plain event handlers and so cannot use the hook itself. Revoking consent stops it immediately.
  const allowed = useAnalyticsConsent();
  useEffect(() => {
    setProductEventsAllowed(allowed);
    return () => setProductEventsAllowed(false);
  }, [allowed]);
  return null;
}
