import { safeCallbackUrl } from "./safeRedirect";

// Google login helpers (customer storefront only). No secrets live here: the OAuth client secret stays on the API.

/** Where the browser is sent to begin Google sign-in (the API redirects on to Google). */
export function googleStartUrl(apiBase: string, returnTo?: string | null): string {
  const base = (apiBase || "").replace(/\/+$/, "");
  return `${base}/v1/auth/google/start?returnTo=${encodeURIComponent(safeCallbackUrl(returnTo))}`;
}

const MESSAGES: Record<string, string> = {
  cancelled: "Google sign-in was cancelled. You can try again or use your email and password.",
  not_configured: "Google sign-in is not available right now. Please use your email and password.",
  invalid_state: "Your Google sign-in session expired or was invalid. Please try again.",
  exchange_failed: "We couldn't complete sign-in with Google. Please try again.",
  invalid_token: "We couldn't verify your Google account. Please try again.",
  email_unverified: "Your Google email address is not verified, so it can't be used to sign in.",
  account_disabled: "This account is disabled. Please contact support.",
  account_not_eligible: "This email can't be used with Google sign-in. Please use your email and password.",
  server_error: "Something went wrong with Google sign-in. Please try again.",
};

/** Message for a `google_error` query value; unknown codes get a generic message (never echoed back). */
export function googleErrorMessage(code: string | null | undefined): string | null {
  if (!code || code === "link_required") return null;
  return MESSAGES[code] ?? MESSAGES.server_error;
}
