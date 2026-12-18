"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTrackingConsentDecision } from "@/hooks/useAnalyticsConsent";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { createPageViewGate } from "@/lib/analyticsConsent";
import { readTrackingSettings } from "@/lib/visitorTrackingCore";
import { configureVisitorTracker, trackPageView } from "@/lib/visitorTracker";

// PHASE 04 - drives the first-party visitor tracker (lib/visitorTracker.ts) from the router:
//  - hands it the consent decision + the public `visitor_tracking` setting (enabled / session timeout);
//  - records ONE page view per path change. The gate absorbs re-renders and React strict-mode double effects, and the short
//    delay lets Next.js update document.title and skips redirects / instantly-replaced routes (no phantom page views).
// It replaces the previous single-purpose beacon; the server still feeds the dashboard's PageViewEvent table from the same data.
const SETTLE_MS = 250;

export default function usePageViewTracker() {
  const pathname = usePathname();
  const { basis, clearPending } = useTrackingConsentDecision();
  const { data, isPending } = usePublicSiteSetting("visitor_tracking");
  // A missing setting (404) means "defaults": enabled, 30 minutes. While it is still loading nothing is sent.
  const settings = readTrackingSettings(data?.data?.value ?? data?.value);
  const ready = !isPending;
  const gate = useRef(createPageViewGate());

  const allowed = ready && settings.enabled && basis !== null;

  useEffect(() => {
    configureVisitorTracker({ enabled: ready && settings.enabled, consent: basis, clearPending, sessionTimeoutMinutes: settings.sessionTimeoutMinutes });
  }, [ready, settings.enabled, settings.sessionTimeoutMinutes, basis, clearPending]);

  useEffect(() => {
    // The admin builder preview (iframe) is not a storefront visit.
    if (!pathname || pathname.startsWith("/homepage-preview")) return;
    if (!allowed) {
      gate.current.shouldSend(pathname, false); // resets the gate: a later re-grant counts the current page once
      return;
    }
    const t = setTimeout(() => {
      if (!gate.current.shouldSend(pathname, true)) return;
      trackPageView(pathname, window.location.search, document.title);
    }, SETTLE_MS);
    return () => clearTimeout(t);
  }, [pathname, allowed]);
}
