"use client";

import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import AccountSidebar from "@/components/Account/AccountSidebar";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { apiErrorStatus } from "@/lib/apiError";
import { customerLoginHref, customerRouteState } from "@/lib/protectedRoute";

const AUTH_ROUTES = ["/account/login", "/account/register", "/account/forgot-password", "/account/reset-password", "/account/google/callback"];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname?.startsWith(route));
  const session = useCustomerSession({ enabled: !isAuthRoute });

  useEffect(() => {
    if (isAuthRoute || customerRouteState({
      isPending: session.isLoading,
      isLoggedIn: session.isLoggedIn,
      isForbidden: session.isForbidden,
      hasError: !!session.error,
      errorStatus: apiErrorStatus(session.error),
    }) !== "unauthorized") return;
    router.replace(customerLoginHref(window.location.pathname, window.location.search));
  }, [isAuthRoute, router, session.error, session.isLoading, session.isLoggedIn]);

  // Login/register are standalone pages — no account chrome around them.
  if (isAuthRoute) return <>{children}</>;

  const routeState = customerRouteState({
    isPending: session.isLoading,
    isLoggedIn: session.isLoggedIn,
    isForbidden: session.isForbidden,
    hasError: !!session.error,
    errorStatus: apiErrorStatus(session.error),
  });

  if (routeState === "loading" || routeState === "unauthorized") {
    return (
      <main className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center" aria-live="polite">
        <p>{routeState === "loading" ? "Checking your account session…" : "Sign in to view your account. Redirecting to login…"}</p>
        {routeState === "unauthorized" && (
          <a className="text-primary underline" href={customerLoginHref(pathname ?? "/account", typeof window === "undefined" ? "" : window.location.search)}>Sign in</a>
        )}
      </main>
    );
  }

  if (routeState === "forbidden") {
    return (
      <main className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center" role="alert">
        <p>This account is not authorized to access customer account pages.</p>
        <a className="text-primary underline" href="/">Return to the store</a>
      </main>
    );
  }

  if (routeState === "error") {
    return (
      <main className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center" role="alert">
        <p>We couldn’t verify your account right now. Check your connection and try again.</p>
        <button type="button" className="rounded bg-primary px-4 py-2 text-white" onClick={() => void session.refetch()}>
          Retry
        </button>
        <a className="text-primary underline" href={customerLoginHref(pathname ?? "/account", typeof window === "undefined" ? "" : window.location.search)}>Go to login</a>
      </main>
    );
  }

  return (
    // Was `min-h-[calc(100vh-332.5px)]` — a hardcoded pixel subtraction
    // assuming a fixed header+footer height. That breaks the moment the
    // header grows (flash sale banner, cookie consent, promo bar, etc.),
    // causing exactly the footer-position bugs this page structure needs
    // to avoid. The parent (pages) layout already establishes a real
    // flex-column chain (`flex flex-col min-h-screen` → `flex-1 flex
    // flex-col`), so this just needs to participate in it with `flex-1`.
    <div className="flex flex-1 flex-col bg-surface-bg pt-24 sm:pt-28">
      <div className="container mx-auto flex w-full flex-1 flex-col gap-4 px-3 py-5 sm:gap-6 sm:px-5 sm:py-8 md:flex-row lg:px-6">
        <AccountSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
