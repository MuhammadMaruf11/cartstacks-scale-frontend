// Pure consent helpers shared by the consent-gated third-party scripts and the first-party
// page-view beacon. No React / DOM imports so the logic is unit-testable (tests/p5).
export type StoredConsent = "accepted" | "rejected" | null;

/** `undefined` means the setting is absent, loading, malformed, or unavailable: callers must fail closed. */
export function resolveConsentRequirement(setting: unknown): boolean | undefined {
  if (!setting || typeof setting !== "object" || Array.isArray(setting)) return undefined;
  if (!Object.prototype.hasOwnProperty.call(setting, "status")) return undefined;
  const status = (setting as { status?: unknown }).status;
  if (status === "yes") return true;
  if (status === "no") return false;
  return undefined;
}

// Name of the existing consent cookie (value: "accepted" | "rejected"). The banner, the preferences control, the
// consent-gated scripts and the page-view hook all read this one cookie and the "cookie-consent-changed" window event.
export const CONSENT_COOKIE = "cookie-consent";

// Reads the decision from a `document.cookie` string. Anything other than the two known values (missing, empty,
// tampered, or a different cookie that merely ends in "cookie-consent") counts as "no decision yet", so a bad value can
// neither allow tracking nor silently hide the banner.
export function parseConsentCookie(cookieString: string): StoredConsent {
  const m = /(?:^|;\s*)cookie-consent=([^;]*)/.exec(cookieString ?? "");
  const v = m?.[1];
  return v === "accepted" || v === "rejected" ? v : null;
}

// consentRequired: true  -> admin enabled the Cookies Agreement; only an explicit "accepted" allows tracking.
//                  false -> nothing to gate against; tracking allowed.
//                  undefined -> setting not known yet (loading / failed); fail closed.
export function isTrackingAllowed(
  consentRequired: boolean | undefined,
  stored: StoredConsent,
): boolean {
  if (consentRequired === undefined) return false;
  if (!consentRequired) return true;
  return stored === "accepted";
}

// One page-view per (path, consent grant): re-renders, React strict-mode double effects and
// repeated "consent changed" events for the same path never send twice. Revoking consent
// resets the gate, so a later re-grant counts the current page once.
export function createPageViewGate() {
  let lastPath: string | null = null;
  return {
    shouldSend(path: string | null | undefined, allowed: boolean): boolean {
      if (!allowed) {
        lastPath = null;
        return false;
      }
      if (!path || path === lastPath) return false;
      lastPath = path;
      return true;
    },
  };
}

interface VendorWindow {
  dataLayer?: unknown[];
  fbq?: (...args: unknown[]) => void;
}

// Tells already-loaded vendors about a consent change. Scripts that were never loaded are
// untouched (nothing is created), so this can never trigger tracking by itself.
export function applyConsentToVendors(w: VendorWindow, allowed: boolean) {
  if (typeof w.fbq === "function") w.fbq("consent", allowed ? "grant" : "revoke");
  if (Array.isArray(w.dataLayer)) {
    const state = allowed ? "granted" : "denied";
    // gtag() pushes the `arguments` object, which is what GTM's Consent Mode reads.
    (function gtag(..._args: unknown[]) {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    })("consent", "update", {
      ad_storage: state,
      analytics_storage: state,
      ad_user_data: state,
      ad_personalization: state,
    });
  }
}
