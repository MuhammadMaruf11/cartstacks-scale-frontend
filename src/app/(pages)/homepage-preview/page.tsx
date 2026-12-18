import type { Metadata } from "next";
import { cookies } from "next/headers";
import HomeLayoutRenderer from "@/components/Home/layout/HomeLayoutRenderer";
import CanvasController from "@/components/Home/layout/CanvasController";
import { AUTH_COOKIES } from "@/lib/authTokens";
import { loadHomepagePreviewLayout } from "@/services/homepagePreviewServerService";
import HomepagePreviewClient from "./HomepagePreviewClient";

// The page stays a Server Component so it can load the draft before invoking
// the async server renderer. Credentials are forwarded server-to-server only.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function HomepagePreview({
  searchParams,
}: {
  searchParams: Promise<{ clean?: string }>;
}) {
  const { clean } = await searchParams;
  const accessCookie = (await cookies()).get(AUTH_COOKIES.admin.access)?.value;
  const retryHref = clean === "1" ? "/homepage-preview?clean=1" : "/homepage-preview";

  if (!accessCookie) {
    return <HomepagePreviewClient message="Admin sign-in is required to load this preview." retryHref={`/login?callbackUrl=${encodeURIComponent(retryHref)}`} actionLabel="Sign in" />;
  }

  try {
    const { layout } = await loadHomepagePreviewLayout(accessCookie);
    if (clean === "1") return <HomeLayoutRenderer layout={layout} mode="live" />;
    return <><CanvasController /><HomeLayoutRenderer layout={layout} mode="builder" /></>;
  } catch (error) {
    const status = (error as { status?: number })?.status;
    const message = status === 401
      ? "Your admin session has expired. Sign in again to load the preview."
      : status === 403
        ? "This account does not have permission to view the Homepage draft."
        : "The Homepage preview could not be loaded. Check the connection and retry.";
    const actionLabel = status === 401 ? "Sign in" : status === 403 ? "Return to Admin" : "Retry preview";
    const actionHref = status === 401
      ? `/login?callbackUrl=${encodeURIComponent(retryHref)}`
      : status === 403 ? "/admin" : retryHref;
    return <HomepagePreviewClient message={message} retryHref={actionHref} actionLabel={actionLabel} />;
  }
}
