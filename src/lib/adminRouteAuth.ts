import { NextRequest, NextResponse } from "next/server";
import siteConfig from "@/config/site.config";
import { AUTH_COOKIES } from "@/lib/authTokens";
import endpoints from "@/lib/endpoints";
import { HOME_LAYOUT_KEY } from "@/components/Home/layout/types";

const COOKIE_NAMES = [AUTH_COOKIES.admin.access, "bikubuy_csrf"];

function forwardedCookies(req: NextRequest): string {
  return COOKIE_NAMES.map((name) => {
    const value = req.cookies.get(name)?.value;
    return value ? `${name}=${encodeURIComponent(value)}` : "";
  }).filter(Boolean).join("; ");
}

/** Protects this same-origin cache revalidation BFF with Origin + the backend signed CSRF cookie. */
export async function refuseIfNotAdmin(req: NextRequest): Promise<NextResponse | null> {
  const origin = req.headers.get("origin");
  if (!origin || origin !== req.nextUrl.origin) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const cookie = forwardedCookies(req);
  const access = req.cookies.get(AUTH_COOKIES.admin.access)?.value;
  const csrfHeader = req.headers.get("x-csrf-token");
  if (!cookie || !access || !csrfHeader) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  try {
    const check = await fetch(new URL("/v1/auth/csrf", siteConfig.publicBaseUrl), {
      method: "GET",
      cache: "no-store",
      headers: { Cookie: cookie, Origin: origin, "X-Auth-Context": "admin" },
    });
    if (!check.ok) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    const body = await check.json() as { data?: { csrfToken?: string } };
    if (body.data?.csrfToken !== csrfHeader) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

    const current = await fetch(new URL(endpoints.settings.getByKey(HOME_LAYOUT_KEY), siteConfig.publicBaseUrl), {
      cache: "no-store",
      headers: {
        Cookie: `${AUTH_COOKIES.admin.access}=${encodeURIComponent(access)}`,
        "X-Auth-Context": "admin",
      },
    });
    // Reuse the backend's original admin-only setting permission check.
    if (!current.ok && current.status !== 404) return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    return null;
  } catch {
    return NextResponse.json({ message: "Authentication check unavailable" }, { status: 503 });
  }
}
