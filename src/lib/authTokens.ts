import type { AuthContext } from "@/lib/authTransport";

// These names identify backend-owned HttpOnly cookies. Browser application code
// must never read, write, or remove their values.
export const AUTH_COOKIES: Record<AuthContext, { access: string; refresh: string }> = {
  admin: { access: "bikubuy_admin_access", refresh: "bikubuy_admin_refresh" },
  customer: { access: "bikubuy_customer_access", refresh: "bikubuy_customer_refresh" },
};

export function getAuthContext(pathname: string): AuthContext {
  return pathname.startsWith("/admin") || pathname === "/login" ? "admin" : "customer";
}

export function loginPathFor(context: AuthContext): string {
  return context === "admin" ? "/login" : "/account/login";
}
