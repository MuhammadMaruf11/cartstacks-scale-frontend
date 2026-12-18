"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Drawer } from "antd";
import {
  MdDashboard,
  MdOutlineShoppingBag,
  MdPerson,
  MdFavoriteBorder,
  MdStarBorder,
  MdLocalOffer,
  MdMenu,
  MdLogout,
} from "react-icons/md";
import { logoutCustomer } from "@/hooks/useAccountAuth";
import toast from "react-hot-toast";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/account", icon: MdDashboard },
  { label: "My Orders", href: "/account/orders", icon: MdOutlineShoppingBag },
  { label: "My Coupons", href: "/account/coupons", icon: MdLocalOffer },
  { label: "Wishlist", href: "/wishlist", icon: MdFavoriteBorder },
  { label: "My Reviews", href: "/account/reviews", icon: MdStarBorder },
  { label: "Profile", href: "/account/profile", icon: MdPerson },
];

function NavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await logoutCustomer();
      router.replace("/account/login");
      if (onNavigate) onNavigate();
    } catch {
      toast.error("Could not log out. Check your connection and try again.");
    }
  };

  return (
    <nav className="flex flex-col gap-1.5 p-1">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`group relative flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ease-in-out ${
              isActive
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-gray-100/80"
            }`}
          >
            <Icon
              size={20}
              className={`transition-transform duration-200 group-hover:scale-110 ${
                isActive
                  ? "text-white"
                  : "text-slate-500 group-hover:text-slate-900"
              }`}
            />
            <span>{item.label}</span>
            {isActive && (
              <span className="absolute right-3 w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse" />
            )}
          </Link>
        );
      })}

      <div className="my-2 border-t border-border-subtle" />

      <button
        onClick={handleLogout}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50/80 transition-all duration-200 active:scale-[0.98]"
      >
        <MdLogout size={20} className="text-rose-500" />
        <span>Logout</span>
      </button>
    </nav>
  );
}

export default function AccountSidebar() {
  const pathname = usePathname();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden md:block w-64 shrink-0">
        <div className="sticky top-28 bg-white border border-border-subtle shadow-sm rounded-2xl p-3">
          <div className="px-4 py-3 mb-2 border-b border-border-subtle">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Account Menu
            </h3>
          </div>
          <NavLinks pathname={pathname} />
        </div>
      </aside>

      {/* Mobile: Menu Toggle Button + Styled Drawer */}
      <div className="md:hidden mb-4">
        <button
          onClick={() => setIsDrawerOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-border-subtle rounded-xl text-sm font-medium text-slate-700 shadow-xs active:bg-surface-bg transition-colors"
        >
          <MdMenu size={20} className="text-primary" />
          <span>Account Navigation</span>
        </button>

        <Drawer
          title={
            <span className="text-base font-semibold text-slate-800">
              My Account
            </span>
          }
          placement="left"
          open={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          styles={{
            body: { padding: "12px" },
          }}
        >
          <NavLinks
            pathname={pathname}
            onNavigate={() => setIsDrawerOpen(false)}
          />
        </Drawer>
      </div>
    </>
  );
}
