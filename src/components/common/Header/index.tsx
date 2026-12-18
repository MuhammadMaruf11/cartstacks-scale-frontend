"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  MdCategory,
  MdClose,
  MdFavoriteBorder,
  MdHome,
  MdLocalShipping,
  MdSearch,
  MdShoppingBag,
  MdStorefront,
  MdSupportAgent,
  MdBolt,
} from "react-icons/md";
import CartDrawer from "@/components/ui/CartDrawer";
import { useCartStore } from "@/store/cart.store";
import { useCategoryMenu } from "@/hooks/useCategories";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useMyProfile } from "@/hooks/useAccountAuth";
import { headerCustomerView } from "@/lib/headerCustomer";
import { useWishlistIds } from "@/hooks/useWishlist";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { MenuItem } from "@/types";
import MobileMenu from "./MobileMenu";
import SearchBox from "./SearchBox";
import HeaderAccountAvatar from "./HeaderAccountAvatar";

const useIsClient = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

const NAV_CATEGORY_LIMIT = 5;

export default function Header() {
  const pathname = usePathname();
  const isClient = useIsClient();
  const items = useCartStore((state) => state.items);
  const { isLoggedIn, customerId } = useCustomerSession();
  // 00E3: the customer's name / image come from the SAME cached ["account","profile"] query the Profile Settings page uses
  // (one shared request, updated in place when the image is changed there). Only fetched for a logged-in customer session.
  const showCustomer = isClient && isLoggedIn;
  const { data: profileRes } = useMyProfile({ enabled: showCustomer });
  const customer = showCustomer ? headerCustomerView(profileRes, customerId) : null;
  const { data: wishlistIds } = useWishlistIds();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { data: headerSettingRes } = usePublicSiteSetting("header_setup");
  const headerConfig = headerSettingRes?.data?.value ?? headerSettingRes?.value;
  const { data: basicInfoRes } = usePublicSiteSetting("basic_information");
  const basicInfo = basicInfoRes?.data?.value ?? basicInfoRes?.value;
  const { data: categoryMenuRes } = useCategoryMenu();
  const categoryMenu = categoryMenuRes?.data ?? categoryMenuRes;
  const navItems: MenuItem[] = Array.isArray(categoryMenu) ? categoryMenu : [];

  const showSearchBar = headerConfig?.showSearchBar !== false;
  const searchPlaceholder = headerConfig?.searchPlaceholder;

  const cartCount = isClient ? items.length : 0;
  const cartTotal = isClient
    ? items.reduce((sum, i) => sum + i.price * i.quantity, 0)
    : 0;
  const wishCount =
    isClient && Array.isArray(wishlistIds) ? wishlistIds.length : 0;

  const linkBase =
    "flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 transition-colors hover:bg-surface-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

  return (
    <header className="fixed inset-x-0 top-0 z-60 border-b border-border-subtle bg-white/95 text-primary shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/95">
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 sm:gap-4 sm:px-5 lg:px-6">
        {/* Left: menu (mobile) + search */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="text-primary">
            <MobileMenu menuItems={navItems} />
          </div>
          {showSearchBar && (
            <div className="hidden w-full max-w-sm sm:block">
              <SearchBox variant="home" placeholder={searchPlaceholder} />
            </div>
          )}
        </div>

        {/* Centre: logo */}
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-lg px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={basicInfo?.siteName || "Home"}
        >
          <Image
            src={
              basicInfo?.headerLogo ||
              headerConfig?.logoUrl ||
              "/images/logo/logo.png"
            }
            alt={basicInfo?.siteName || "CartStacks Scale"}
            width={120}
            height={44}
            priority
            className="h-8 w-auto max-w-24 object-contain sm:h-10 sm:max-w-32"
          />
        </Link>

        {/* Right: search toggle (mobile), account, wishlist, cart */}
        <div className="flex items-center justify-end gap-1 md:gap-3">
          {showSearchBar && (
            <button
              type="button"
              onClick={() => setIsSearchOpen((v) => !v)}
              aria-label={isSearchOpen ? "Close search" : "Open search"}
              aria-expanded={isSearchOpen}
              aria-controls="storefront-search-panel"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-xl text-text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:hidden"
            >
              {isSearchOpen ? <MdClose aria-hidden="true" /> : <MdSearch aria-hidden="true" />}
            </button>
          )}

          <Link
            href="/account"
            title={customer?.hasName ? customer.label : "My Account"}
            className="hidden min-h-11 items-center gap-2 rounded-xl px-2 py-1.5 text-text-secondary transition-colors hover:bg-surface-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:flex"
          >
            <HeaderAccountAvatar
              image={customer?.image}
              sizeClass="h-7 w-7"
              iconClass="text-[28px] text-primary/80"
            />
            <span className="flex min-w-0 flex-col text-left leading-tight">
              <span className="text-[10px] font-medium text-text-muted">
                Welcome
              </span>
              <span className="max-w-[120px] truncate text-[12px] font-bold text-primary lg:max-w-[160px]">
                {customer ? customer.label : "Sign in"}
              </span>
            </span>
          </Link>
          <Link
            href="/account"
            aria-label={customer?.hasName ? `${customer.label} - My account` : "My account"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-2xl text-text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
          >
            <HeaderAccountAvatar
              image={customer?.image}
              sizeClass="h-6 w-6"
              iconClass=""
            />
          </Link>

          <Link
            href="/wishlist"
            aria-label="Wishlist"
            title="Wishlist"
            className="relative hidden min-h-11 items-center gap-1.5 rounded-xl px-2 py-1.5 text-text-secondary transition-colors hover:bg-surface-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex"
          >
            <span className="relative flex items-center justify-center">
              <MdFavoriteBorder className="text-[22px]" />
              {wishCount > 0 && (
                <span className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-badge-discount text-[9px] font-bold text-white ring-2 ring-white">
                  {wishCount > 99 ? "99+" : wishCount}
                </span>
              )}
            </span>
            <span className="hidden flex-col text-left leading-tight lg:flex">
              <span className="text-[10px] font-medium text-text-muted">
                Saved
              </span>
              <span className="text-[12px] font-bold text-primary">
                Wishlist
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open cart"
            className="flex min-h-11 items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-2.5 py-1.5 text-primary transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3"
          >
            <span className="relative flex items-center justify-center">
              <MdShoppingBag className="text-[22px]" />
              {cartCount > 0 && (
                <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-primary px-1.5 text-center text-[9px] font-bold text-white ring-2 ring-white">
                  {cartCount}
                </span>
              )}
            </span>
            <span className="hidden flex-col text-left leading-tight sm:flex">
              <span className="text-[9px] font-semibold uppercase text-primary/80">
                Total
              </span>
              <span className="text-[12px] font-extrabold">
                ৳{cartTotal.toLocaleString("en-BD")}
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Mobile search panel */}
      {showSearchBar && isSearchOpen && (
        <div id="storefront-search-panel" className="border-t border-border-subtle bg-white px-4 py-3 shadow-sm sm:hidden">
          <SearchBox variant="home" placeholder={searchPlaceholder} />
        </div>
      )}

      {/* Secondary navigation */}
      <nav
        aria-label="Main store navigation"
        className="no-scrollbar h-11 overflow-x-auto border-t border-border-subtle bg-white"
      >
        <div className="mx-auto flex h-full max-w-7xl items-center gap-1 whitespace-nowrap px-3 text-xs font-medium text-text-secondary sm:px-5 md:gap-2 lg:justify-center lg:px-6">
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={`${linkBase} font-bold ${
              pathname === "/"
                ? "bg-primary/10 text-primary"
                : "text-text-secondary"
            }`}
          >
            <MdHome aria-hidden="true" className="text-base" /> Home
          </Link>

          <Link
            href="/products"
            aria-current={pathname === "/products" ? "page" : undefined}
            className={`${linkBase} ${
              pathname === "/products"
                ? "bg-primary/10 text-primary"
                : "text-text-secondary"
            }`}
          >
            <MdCategory aria-hidden="true" className="text-base text-secondary" /> All Products
          </Link>

          <Link
            href="/flash-sale"
            aria-current={pathname === "/flash-sale" ? "page" : undefined}
            className={`${linkBase} ${
              pathname === "/flash-sale"
                ? "bg-orange-50 text-badge-flash"
                : "text-text-secondary hover:bg-orange-50"
            }`}
          >
            <MdBolt aria-hidden="true" className="text-base" /> Flash Deals
          </Link>

          {navItems.slice(0, NAV_CATEGORY_LIMIT).map((item) => {
            const categoryHref = `/categories/${item.slug}`;
            const isActive = pathname === categoryHref;
            return (
              <Link
                key={item.slug}
                href={categoryHref}
                aria-current={isActive ? "page" : undefined}
                className={`${linkBase} ${
                  isActive ? "text-primary font-bold" : "text-text-secondary"
                }`}
              >
                {item.name}
              </Link>
            );
          })}

          <Link
            href="/shops"
            aria-current={pathname === "/shops" ? "page" : undefined}
            className={`${linkBase} ${
              pathname === "/shops"
                ? "bg-primary/10 text-primary"
                : "text-text-secondary"
            }`}
          >
            <MdStorefront aria-hidden="true" className="text-base text-secondary" /> Shops
          </Link>

          <Link
            href="/campaign"
            aria-current={pathname === "/campaign" ? "page" : undefined}
            className={`${linkBase} ${
              pathname === "/campaign"
                ? "bg-primary/10 text-primary"
                : "text-text-secondary"
            }`}
          >
            <MdLocalShipping aria-hidden="true" className="text-base text-secondary" /> Campaign
          </Link>

          <span className="mx-1 h-4 w-px shrink-0 bg-border-subtle" />

          <Link
            href="/contact"
            aria-current={pathname === "/contact" ? "page" : undefined}
            className={`${linkBase} ${
              pathname === "/contact"
                ? "bg-primary/10 text-primary"
                : "text-text-secondary"
            }`}
          >
            <MdSupportAgent aria-hidden="true" className="text-base" /> Customer Care
          </Link>
        </div>
      </nav>
    </header>
  );
}
