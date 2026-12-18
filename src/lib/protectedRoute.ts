export type CustomerRouteState = "loading" | "authorized" | "unauthorized" | "forbidden" | "error";
export type AdminRouteState = CustomerRouteState;

/** Cookies are scoped to hosts, not ports. A localhost API on :4000 can set a
 * host-only HttpOnly cookie that the Next proxy on :3000 receives. */
export function sharesCookieHost(apiOrigin: string, pageOrigin: string): boolean {
  try {
    const api = new URL(apiOrigin);
    const page = new URL(pageOrigin);
    const validProtocol = (protocol: string) => protocol === "http:" || protocol === "https:";
    return validProtocol(api.protocol) && validProtocol(page.protocol) && api.hostname === page.hostname;
  } catch {
    return false;
  }
}

/** A refresh cookie preserves a session while the backend rotates its access cookie. */
export function customerGuestRedirectPath(accessCookie?: string, refreshCookie?: string): string | null {
  return accessCookie || refreshCookie ? null : "/account/login";
}

export function adminRouteState(input: {
  isPending: boolean;
  isLoggedIn: boolean;
  isForbidden?: boolean;
  hasError: boolean;
  errorStatus?: number;
}): AdminRouteState {
  if (input.isPending) return "loading";
  if (input.isLoggedIn) return "authorized";
  if (input.isForbidden || input.errorStatus === 403) return "forbidden";
  if (!input.hasError || input.errorStatus === 401) return "unauthorized";
  return "error";
}

export function customerRouteState(input: {
  isPending: boolean;
  isLoggedIn: boolean;
  isForbidden?: boolean;
  hasError: boolean;
  errorStatus?: number;
}): CustomerRouteState {
  if (input.isPending) return "loading";
  if (input.isLoggedIn) return "authorized";
  if (input.isForbidden || input.errorStatus === 403) return "forbidden";
  if (!input.hasError || input.errorStatus === 401) return "unauthorized";
  return "error";
}

export function customerLoginHref(pathname: string, search = ""): string {
  const safePath = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/account";
  if (safePath === "/account") return "/account/login";
  const destination = `${safePath}${search.startsWith("?") ? search : ""}`;
  return `/account/login?callbackUrl=${encodeURIComponent(destination)}`;
}
