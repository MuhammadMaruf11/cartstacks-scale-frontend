"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IoChevronDown, IoClose } from "react-icons/io5";
import { RiLogoutBoxRLine } from "react-icons/ri";
import { ADMIN_SIDEBAR_DATA } from "../constant/adminSidebarData";
import { filterSidebarByModuleState, filterSidebarByPermission } from "../constant/sidebarPermissions";
import { useLogout } from "@/hooks/useLogout";
import { usePermissions } from "@/hooks/usePermissions";
import { useAdminSession } from "@/hooks/useAdminSession";
import { useAdminStore } from "../../store/useAdminStore";
import { useClientFeatureConfig } from "@/hooks/usePlatformFoundation";

interface Props {
  isSidebarOpen: boolean;
}

function isActivePath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Admin navigation. Items come only from ADMIN_SIDEBAR_DATA, filtered by the
 * existing permission check — nothing is added here. The same markup renders
 * as a fixed rail on desktop and as an off-canvas drawer below `lg`.
 */
export default function AdminSidebar({ isSidebarOpen }: Props) {
  const pathname = usePathname() ?? "";
  const { isMobileNavOpen, closeMobileNav } = useAdminStore();
  const { hasPermission, isLoading: permissionsLoading, isError: permissionsError } = usePermissions();
  const { user: adminUser } = useAdminSession();
  const { data: clientFeatures, isLoading: featuresLoading, isError: featuresError } = useClientFeatureConfig();
  // Keep destinations reachable while permission metadata is loading or
  // temporarily unavailable. The backend remains the authorization boundary
  // and will return an explicit denial for a user without the needed grant.
  const roleVisibleSidebarData = ADMIN_SIDEBAR_DATA.filter(
    (item) => !item.superAdminOnly || adminUser?.role === "SUPER_ADMIN",
  );
  const visibleByPermission = permissionsLoading || permissionsError
    ? roleVisibleSidebarData
    : filterSidebarByPermission(roleVisibleSidebarData, hasPermission);
  // Registry failure preserves the previous navigation. Only an explicit, successfully loaded
  // registry state can hide a module, and the backend remains authoritative for every operation.
  const visibleSidebarData = featuresLoading || featuresError || !clientFeatures
    ? visibleByPermission
    : filterSidebarByModuleState(visibleByPermission, clientFeatures.modules);
  const { mutate: logout, isPending } = useLogout();

  // Groups the user toggled by hand. The choice is remembered only for the page it
  // was made on, so navigating always re-opens the group that holds the new route,
  // while a click can still collapse (or open) any group, including the active one.
  const [manual, setManual] = useState<{ at: string; open: Record<string, boolean> }>({
    at: "",
    open: {},
  });
  const manualOpen = manual.at === pathname ? manual.open : {};

  // Close the drawer after navigating, and on Escape.
  useEffect(() => {
    closeMobileNav();
  }, [pathname, closeMobileNav]);
  useEffect(() => {
    if (!isMobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeMobileNav();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMobileNavOpen, closeMobileNav]);

  // In the drawer the labels are always visible; on desktop they follow the
  // collapse state.
  const showLabels = isSidebarOpen || isMobileNavOpen;

  // The most specific child match wins so two children sharing a prefix
  // (e.g. /orders and /orders/create) do not both light up.
  const activeChildPath = (
    children: { path: string }[],
    activeBase?: string,
  ) => {
    const hits = children.filter((c) => isActivePath(pathname, c.path));
    const best = hits.sort((a, b) => b.path.length - a.path.length)[0]?.path;
    // Detail pages under the group's base (e.g. product edit) light the first child.
    if (!best && activeBase && isActivePath(pathname, activeBase)) return children[0]?.path;
    return best;
  };

  return (
    <>
      {isMobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-secondary/40 lg:hidden"
          onClick={closeMobileNav}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r border-border-subtle bg-white transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0 lg:transition-[width] ${
          isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
        } ${isSidebarOpen ? "lg:w-64" : "lg:w-20"} flex h-dvh shrink-0 flex-col print:hidden`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border-subtle px-3">
          <Link href="/admin/dashboard" className="flex flex-1 justify-center">
            <Image
              src="/images/logo/logo.png"
              alt="CartStacks Scale admin"
              width={250}
              height={68}
              priority
              className={`object-contain ${showLabels ? "w-36" : "w-10"} h-auto`}
            />
          </Link>
          <button
            type="button"
            onClick={closeMobileNav}
            className="rounded-md p-2 text-text-secondary hover:bg-surface-muted lg:hidden"
            aria-label="Close menu"
          >
            <IoClose className="h-5 w-5" />
          </button>
        </div>

        <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto p-2">
          {visibleSidebarData?.map((item) => {
            const children = (item.children ?? []).filter(
              (child) => !child.superAdminOnly || adminUser?.role === "SUPER_ADMIN",
            );
            const hasChildren = children.length > 0;
            const groupActive = hasChildren
              ? !!activeChildPath(children, item.activeBase)
              : isActivePath(pathname, item.path);
            const isOpen =
              hasChildren && (manualOpen[item.name] ?? groupActive);
            const rowClass = `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
              groupActive
                ? "bg-primary/10 text-primary"
                : "text-text-secondary hover:bg-surface-muted"
            } ${showLabels ? "" : "justify-center"}`;

            return (
              <div key={item.name}>
                {hasChildren && !showLabels ? (
                  // Collapsed rail: submenus are hidden, so the icon links straight to the
                  // group's first page instead of being a button that does nothing.
                  <Link
                    href={children[0].path}
                    aria-current={groupActive ? "page" : undefined}
                    title={item.name}
                    className={rowClass}
                  >
                    <span className="text-lg">{item.icon}</span>
                  </Link>
                ) : hasChildren ? (
                  <button
                    type="button"
                    onClick={() =>
                      setManual({
                        at: pathname,
                        open: { ...manualOpen, [item.name]: !isOpen },
                      })
                    }
                    aria-expanded={isOpen}
                    title={showLabels ? undefined : item.name}
                    className={`${rowClass} cursor-pointer`}
                  >
                    <span className="text-lg">{item.icon}</span>
                    {showLabels && (
                      <>
                        <span className="flex-1">{item.name}</span>
                        <IoChevronDown
                          className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={item.path}
                    aria-current={groupActive ? "page" : undefined}
                    title={showLabels ? undefined : item.name}
                    className={rowClass}
                  >
                    <span className="text-lg">{item.icon}</span>
                    {showLabels && <span>{item.name}</span>}
                  </Link>
                )}

                {hasChildren && isOpen && showLabels && (
                  <div className="my-1 ml-5 space-y-0.5 border-l border-border-subtle pl-3">
                    {(() => {
                      const active = activeChildPath(children, item.activeBase);
                      return children.map((child) => (
                        <Link
                          key={child.path}
                          href={child.path}
                          aria-current={child.path === active ? "page" : undefined}
                          className={`block rounded-md px-3 py-1.5 text-sm transition-colors ${
                            child.path === active
                              ? "bg-primary/10 font-medium text-primary"
                              : "text-text-muted hover:bg-surface-muted hover:text-text-secondary"
                          }`}
                        >
                          {child.name}
                        </Link>
                      ));
                    })()}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-border-subtle p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => logout()}
            disabled={isPending}
            title={showLabels ? undefined : "Logout"}
            className={`flex w-full items-center gap-3 rounded-lg border border-border-subtle px-3 py-2.5 text-sm font-medium text-badge-discount transition-colors hover:bg-badge-discount/10 disabled:cursor-not-allowed disabled:opacity-60 ${showLabels ? "" : "justify-center"}`}
          >
            <RiLogoutBoxRLine className="text-lg" />
            {showLabels && <span>{isPending ? "Signing out…" : "Logout"}</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
