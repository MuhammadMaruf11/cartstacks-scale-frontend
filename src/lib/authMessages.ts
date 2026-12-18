import type { AuthContext } from "@/lib/authTransport";

/** Convert sign-in transport/API failures to short, useful messages without exposing raw server text. */
export function authLoginFailureMessage(error: unknown, context: AuthContext): string {
  const candidate = error && typeof error === "object" ? error as { message?: unknown; response?: { status?: unknown } } : {};
  if (candidate.message === "This account is not authorized for admin access.") {
    return "This account cannot sign in to the admin area.";
  }
  if (candidate.message === "Customer session could not be verified") {
    return "We couldn't verify the customer sign-in response. Please try again.";
  }

  const status = candidate.response?.status;
  if (status === 401) return "Invalid email or password.";
  if (status === 403) return `This account cannot sign in to the ${context} area.`;
  if (status === 429) return "Too many sign-in attempts. Please wait a moment and try again.";
  if (typeof status === "number" && status >= 500) return "Sign-in is temporarily unavailable. Please try again shortly.";
  if (!candidate.response) return "We couldn't reach the sign-in service. Check your connection and try again.";
  return "We couldn't sign you in. Check your details and try again.";
}
