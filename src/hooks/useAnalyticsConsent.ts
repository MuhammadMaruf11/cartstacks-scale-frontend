"use client";

import { useEffect, useState } from "react";
import { getStoredConsent } from "@/components/common/CookieConsentBanner";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { isTrackingAllowed, resolveConsentRequirement } from "@/lib/analyticsConsent";
import { consentBasisFor, type ConsentBasis } from "@/lib/visitorTrackingCore";

// Whether non-essential analytics may run right now. Uses the existing Cookies Agreement setting
// and the existing "cookie-consent" cookie / "cookie-consent-changed" event - no new consent state.
export default function useAnalyticsConsent(): boolean {
  return useTrackingConsentBasis() !== null;
}

// PHASE 04 - same decision as above, but says WHY tracking may run: "granted" (the visitor accepted) or "not_required" (the
// Cookies Agreement is off, nothing to gate). null = must not track (declined, undecided, or the setting is not known yet).
export function useTrackingConsentBasis(): ConsentBasis | null {
  return useTrackingConsentDecision().basis;
}

export function useTrackingConsentDecision(): { basis: ConsentBasis | null; clearPending: boolean } {
  const { data } = usePublicSiteSetting("cookies_agreement");
  const config = data?.data?.value ?? data?.value;
  const consentRequired = resolveConsentRequirement(config);

  const [stored, setStored] = useState<"accepted" | "rejected" | null>(null);
  const [consentRead, setConsentRead] = useState(false);

  useEffect(() => {
    const sync = () => { setStored(getStoredConsent()); setConsentRead(true); };
    sync();
    window.addEventListener("cookie-consent-changed", sync);
    return () => window.removeEventListener("cookie-consent-changed", sync);
  }, []);

  // isTrackingAllowed stays the single source of truth for "may we track"; the basis only labels the answer.
  const basis = isTrackingAllowed(consentRequired, stored) ? consentBasisFor(consentRequired, stored) : null;
  return {
    basis,
    // Distinguish a real opt-out from the brief unknown state during initial load/remount.
    clearPending: consentRequired === true && consentRead && stored !== "accepted",
  };
}
