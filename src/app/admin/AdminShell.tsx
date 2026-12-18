"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spin } from "antd";
import AdminSecurityGuard from "@/components/security/AdminSecurityGuard";
import AdminNavbar from "./_components/common/AdminNavbar";
import AdminSidebar from "./_components/common/AdminSidebar";
import AdminTheme from "./_components/common/AdminTheme";
import LayoutClient from "./LayoutClient";
import { useAdminStore } from "./store/useAdminStore";
import { useAdminSession } from "@/hooks/useAdminSession";
import { apiErrorStatus } from "@/lib/apiError";
import { adminRouteState } from "@/lib/protectedRoute";
import { usePermissions } from "@/hooks/usePermissions";

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isSidebarOpen, toggleSidebar } = useAdminStore();
  const router = useRouter();
  const session = useAdminSession();
  const permissions = usePermissions({ enabled: session.isLoggedIn });
  const routeState = adminRouteState({
    isPending: session.isPending,
    isLoggedIn: session.isLoggedIn,
    isForbidden: session.isForbidden,
    hasError: !!session.error,
    errorStatus: apiErrorStatus(session.error),
  });

  useEffect(() => {
    if (routeState === "unauthorized") {
      router.replace(`/login?callbackUrl=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
    }
  }, [router, routeState]);

  if (routeState === "loading") return <div className="flex min-h-screen items-center justify-center"><Spin size="large" /></div>;
  if (routeState === "unauthorized" || routeState === "forbidden" || routeState === "error") {
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center">
        <p>{routeState === "unauthorized" ? "An administrator session is required to open this page." : routeState === "forbidden" ? "This account does not have an authorized admin role." : "Your admin session could not be verified. Check your connection and retry."}</p>
        {routeState === "unauthorized" ? (
          <a className="text-primary underline" href={`/login?callbackUrl=${encodeURIComponent(typeof window === "undefined" ? "/admin/dashboard" : `${window.location.pathname}${window.location.search}`)}`}>Sign in</a>
        ) : (
          <button type="button" className="rounded bg-primary px-4 py-2 text-white" onClick={() => void session.refetch()}>Retry</button>
        )}
      </div>
    );
  }

  return (
    <AdminTheme>
    <div className="flex h-dvh overflow-hidden bg-surface-bg print:block print:h-auto print:overflow-visible">
      <AdminSecurityGuard />
      <AdminSidebar isSidebarOpen={isSidebarOpen} />

      <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden print:block print:h-auto print:overflow-visible">
        <AdminNavbar
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
        />

        <div className="flex-1 overflow-y-auto print:overflow-visible">
          <LayoutClient>
            {permissions.isError && (
              <div role="alert" className="mx-auto mb-3 w-full rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p>Admin permission details could not be loaded. Navigation remains available; protected actions still require backend permission.</p>
                <button type="button" className="mt-1 font-medium underline" onClick={() => void permissions.refetch()}>Retry permission lookup</button>
              </div>
            )}
            <main className="admin-main mx-auto w-full p-4 sm:p-6">{children}</main>
          </LayoutClient>
        </div>
      </div>
    </div>
    </AdminTheme>
  );
}
