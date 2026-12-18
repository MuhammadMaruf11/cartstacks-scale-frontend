// Post-login redirect target validation. `callbackUrl` comes from the query
// string, so it must never be allowed to send a customer to another site
// (open redirect). Only same-site relative paths are accepted: a single leading
// "/", not "//host" (protocol-relative), not "/\host" (browser-normalised to
// "//host"), and no control characters.
export function safeCallbackUrl(raw: string | null | undefined, fallback = "/account"): string {
  if (!raw) return fallback;
  const v = raw.trim();
  if (!v.startsWith("/")) return fallback;
  if (v.startsWith("//") || v.startsWith("/\\")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(v)) return fallback;
  return v;
}

/** A safe same-origin callback must also stay inside the identity's own area. */
export function safeAuthCallbackUrl(
  raw: string | null | undefined,
  context: "admin" | "customer",
  fallback?: string,
): string {
  const defaultPath = fallback ?? (context === "admin" ? "/admin/dashboard" : "/account");
  const candidate = safeCallbackUrl(raw, defaultPath);
  const inContext = context === "admin"
    ? candidate === "/admin" || candidate.startsWith("/admin/")
    : candidate !== "/login" && candidate !== "/admin" && !candidate.startsWith("/admin/");
  if (!inContext) return defaultPath;
  if (context === "customer" && ["/account/login", "/account/register", "/account/forgot-password", "/account/reset-password"].some((path) => candidate.split(/[?#]/)[0] === path)) {
    return defaultPath;
  }
  return candidate;
}
