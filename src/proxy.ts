import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import siteConfig from "@/config/site.config";
import { AUTH_COOKIES } from "@/lib/authTokens";
import { customerGuestRedirectPath } from "@/lib/protectedRoute";

// For customer routes, host-only cookies are available to Next even when the
// localhost API and frontend use different ports. Keep the admin proxy's
// existing same-origin behavior unchanged.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const context = pathname.startsWith("/admin") ? "admin" : pathname.startsWith("/account") ? "customer" : null;
  const isProtected = context === "admin"
    ? pathname.startsWith("/admin")
    : context === "customer" && pathname.startsWith("/account") && ![
      "/account/login", "/account/register", "/account/forgot-password", "/account/reset-password", "/account/google/callback",
    ].some((route) => pathname.startsWith(route));

  if (isProtected && context) {
    if (context === "customer") {
      const loginPath = customerGuestRedirectPath(
        request.cookies.get(AUTH_COOKIES.customer.access)?.value,
        request.cookies.get(AUTH_COOKIES.customer.refresh)?.value,
      );
      if (loginPath) return NextResponse.redirect(new URL(loginPath, request.url));
    } else {
      let canReadAuthCookie = false;
      try {
        const apiOrigin = new URL(siteConfig.publicBaseUrl).origin;
        canReadAuthCookie = apiOrigin === request.nextUrl.origin;
      } catch { /* admin client guard is fallback */ }
      const accessCookie = request.cookies.get(AUTH_COOKIES.admin.access)?.value;
      if (canReadAuthCookie && !accessCookie) {
        const login = new URL("/login", request.url);
        login.searchParams.set("callbackUrl", `${pathname}${request.nextUrl.search}`);
        return NextResponse.redirect(login);
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login", "/account/:path*"],
};
