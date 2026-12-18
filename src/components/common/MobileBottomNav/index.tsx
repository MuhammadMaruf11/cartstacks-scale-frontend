/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { HiOutlineHome, HiOutlineHeart, HiOutlineUser } from "react-icons/hi2";
import { HiOutlineShoppingBag } from "react-icons/hi";
import { MdOutlineReceiptLong } from "react-icons/md";
import { useCartStore } from "@/store/cart.store";
import { useCartDrawerStore } from "@/store/cartDrawer.store";
import { useHideOnScroll } from "@/hooks/useHideOnScroll";
import { useCustomerSession } from "@/hooks/useCustomerSession";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const cartCount = useCartStore((state) => state.items.length);
  const openCart = useCartDrawerStore((state) => state.open);

  const { isLoggedIn } = useCustomerSession();
  // Mini Phase 09: hide on scroll down / show on scroll up (mobile only; the nav is md:hidden anyway).
  const visible = useHideOnScroll({ resetKey: pathname });

  // Publish the state so other fixed bottom bars (product sticky bar, cookie pill) can follow the nav - see globals.css.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mobileNav = visible ? "visible" : "hidden";
    return () => {
      delete root.dataset.mobileNav;
    };
  }, [visible]);

  // ব্রাউজারে মাউন্ট হওয়ার পর কুকি চেক করা হলো, যা সার্ভার ও ক্লায়েন্টের প্রথম মিল বজায় রাখে
  const isActive = (href: string) => pathname === href;

  return (
    // Hidden on md+ — desktop already has the full header nav + cart button.
    // While hidden it is translated fully off-screen and made inert (not focusable / not clickable / not announced).
    <nav
      data-testid="mobile-bottom-nav"
      data-visible={visible}
      inert={!visible}
      className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <div className="grid grid-cols-4 h-14">
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
            isActive("/") ? "text-black font-semibold" : "text-gray-500"
          }`}
        >
          <HiOutlineHome className="text-xl" />
          Home
        </Link>

        <Link
          href="/wishlist"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
            isActive("/wishlist") ? "text-black font-semibold" : "text-gray-500"
          }`}
        >
          <HiOutlineHeart className="text-xl" />
          Wishlist
        </Link>

        <button
          onClick={openCart}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] text-gray-500"
        >
          <span className="relative">
            <HiOutlineShoppingBag className="text-xl" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-red-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </span>
          Cart
        </button>

        {isLoggedIn ? (
          <Link
            href="/account/orders"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
              isActive("/account/orders")
                ? "text-black font-semibold"
                : "text-gray-500"
            }`}
          >
            <MdOutlineReceiptLong className="text-xl" />
            Orders
          </Link>
        ) : (
          <Link
            href="/account/login"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
              isActive("/account/login")
                ? "text-black font-semibold"
                : "text-gray-500"
            }`}
          >
            <HiOutlineUser className="text-xl" />
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}
