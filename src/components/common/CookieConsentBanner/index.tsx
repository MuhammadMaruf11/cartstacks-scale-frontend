/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { CONSENT_COOKIE, parseConsentCookie } from "@/lib/analyticsConsent";

export function getStoredConsent(): "accepted" | "rejected" | null {
  if (typeof window === "undefined") return null;
  return parseConsentCookie(document.cookie);
}

function storeConsent(value: "accepted" | "rejected") {
  document.cookie = `${CONSENT_COOKIE}=${value}; path=/; max-age=${60 * 60 * 24 * 365}`;
}

// Minimal, production-appropriate consent banner — not a full compliance
// framework. Text/enabled state come from the real Cookies Agreement admin
// setting; the decision is persisted so the banner only appears until the visitor
// chooses. A small persistent "Cookie preferences" button then lets them reopen it
// and change their mind (including revoking an earlier "Accept"): the same
// "cookie-consent" cookie and "cookie-consent-changed" event are reused, so the
// first-party page views, GTM and Meta Pixel follow the new decision immediately.
export default function CookieConsentBanner() {
  const { data } = usePublicSiteSetting("cookies_agreement");
  const config = data?.data?.value ?? data?.value;

  const [decision, setDecision] = useState<"accepted" | "rejected" | null>(
    "accepted",
  );
  const [hydrated, setHydrated] = useState(false);
  // true while the visitor has deliberately reopened the banner to review/change an earlier decision
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const sync = () => setDecision(getStoredConsent());
    sync();
    setHydrated(true);
    window.addEventListener("cookie-consent-changed", sync);
    return () => window.removeEventListener("cookie-consent-changed", sync);
  }, []);

  if (!hydrated || !config || config.status !== "yes") return null;

  // A decision exists and the banner is closed: only the small reopen control is shown.
  if (decision !== null && !reopened) {
    return (
      <button
        type="button"
        onClick={() => setReopened(true)}
        className="storefront-cookie-preferences fixed left-3 bottom-[calc(var(--mobile-nav-height)+1rem)] translate-y-(--mobile-nav-shift) transition-transform duration-300 ease-out motion-reduce:transition-none md:bottom-3 md:translate-y-0 z-40 rounded-full border border-border-subtle bg-background/95 px-3 py-1.5 text-xs text-text-secondary shadow hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Manage cookie preferences
      </button>
    );
  }

  const handleChoice = (value: "accepted" | "rejected") => {
    storeConsent(value);
    setDecision(value);
    setReopened(false);
    // Let any listeners (tracking scripts) know without a full page reload.
    window.dispatchEvent(new Event("cookie-consent-changed"));
  };

  const optionClass = (value: "accepted" | "rejected", primary: boolean) =>
    `px-4 py-2 text-sm rounded-lg ${
      primary
        ? "bg-primary text-white hover:brightness-95"
        : "border border-border-subtle text-text-secondary hover:bg-surface-muted"
    } ${decision === value ? "ring-2 ring-offset-1 ring-primary" : ""}`;

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="storefront-cookie-dialog fixed bottom-0 left-0 right-0 z-999 border-t border-border-subtle p-4 shadow-lg"
    >
      <div className="container mx-auto flex flex-col sm:flex-row items-center gap-4 justify-between">
        <div
          className="text-sm text-text-secondary [&_p]:m-0"
          dangerouslySetInnerHTML={{ __html: config.agreementText }}
        />
        <div className="flex flex-col items-center gap-2 shrink-0">
          {decision !== null && (
            <p className="m-0 text-xs text-text-muted">
              Current choice: {decision === "accepted" ? "Accepted" : "Rejected"}
            </p>
          )}
          <div className="flex gap-2">
            {decision !== null && (
              <button
                type="button"
                onClick={() => setReopened(false)}
                className="px-4 py-2 text-sm text-text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Close
              </button>
            )}
            <button
              type="button"
              onClick={() => handleChoice("rejected")}
              className={optionClass("rejected", false)}
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => handleChoice("accepted")}
              className={optionClass("accepted", true)}
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
