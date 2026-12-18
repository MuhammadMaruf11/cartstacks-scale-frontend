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
  const isActive = (href: string) =>
    pathname === href || (href !== "/" && !!pathname?.startsWith(`${href}/`));
  const navLinkClass = (href: string) =>
    `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
      isActive(href) ? "font-semibold text-primary" : "text-text-muted hover:text-primary"
    }`;

  return (
    // Hidden on md+ — desktop already has the full header nav + cart button.
    // While hidden it is translated fully off-screen and made inert (not focusable / not clickable / not announced).
    <nav
      data-testid="mobile-bottom-nav"
      data-visible={visible}
      inert={!visible}
      aria-label="Mobile store navigation"
      className={`storefront-mobile-nav fixed bottom-0 left-0 right-0 z-50 border-t border-border-subtle bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgb(15_23_42/0.06)] backdrop-blur transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none md:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <div className="grid h-14 grid-cols-4 px-1">
        <Link
          href="/"
          aria-current={isActive("/") ? "page" : undefined}
          className={navLinkClass("/")}
        >
          <HiOutlineHome aria-hidden="true" className="text-xl" />
          Home
        </Link>

        <Link
          href="/wishlist"
          aria-current={isActive("/wishlist") ? "page" : undefined}
          className={navLinkClass("/wishlist")}
        >
          <HiOutlineHeart aria-hidden="true" className="text-xl" />
          Wishlist
        </Link>

        <button
          type="button"
          onClick={openCart}
          aria-label={cartCount ? `Open cart with ${cartCount} item types` : "Open cart"}
          className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] text-text-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        >
          <span className="relative">
            <HiOutlineShoppingBag aria-hidden="true" className="text-xl" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-white">
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </span>
          Cart
        </button>

        {isLoggedIn ? (
          <Link
            href="/account/orders"
            aria-current={isActive("/account/orders") ? "page" : undefined}
            className={navLinkClass("/account/orders")}
          >
            <MdOutlineReceiptLong aria-hidden="true" className="text-xl" />
            Orders
          </Link>
        ) : (
          <Link
            href="/account/login"
            aria-current={isActive("/account/login") ? "page" : undefined}
            className={navLinkClass("/account/login")}
          >
            <HiOutlineUser aria-hidden="true" className="text-xl" />
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}
