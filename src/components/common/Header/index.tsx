"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  MdCategory,
  MdFavoriteBorder,
  MdHome,
  MdLocalShipping,
  MdShoppingBag,
  MdStorefront,
  MdSupportAgent,
  MdBolt,
} from "react-icons/md";
import { useCartDrawerStore } from "@/store/cartDrawer.store";
import { useCartStore } from "@/store/cart.store";
import { useCategoryMenu, useCategoryTree } from "@/hooks/useCategories";
import { buildMegaTree, unwrapList } from "@/lib/megaMenu";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useMyProfile } from "@/hooks/useAccountAuth";
import { headerCustomerView } from "@/lib/headerCustomer";
import { useWishlistIds } from "@/hooks/useWishlist";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { MenuItem } from "@/types";
import MobileMenu from "./MobileMenu";
import CategoryMegaMenu from "./CategoryMegaMenu";
import SearchBox from "./SearchBox";
import HeaderAccountAvatar from "./HeaderAccountAvatar";

const useIsClient = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

const NAV_CATEGORY_LIMIT = 4;

export default function Header() {
  const pathname = usePathname();
  const isClient = useIsClient();
  const items = useCartStore((state) => state.items);
  const { isLoggedIn, customerId } = useCustomerSession();
  const showCustomer = isClient && isLoggedIn;
  const { data: profileRes } = useMyProfile({ enabled: showCustomer });
  const customer = showCustomer
    ? headerCustomerView(profileRes, customerId)
    : null;
  const { data: wishlistIds } = useWishlistIds();
  const openCart = useCartDrawerStore((state) => state.open);

  const { data: headerSettingRes } = usePublicSiteSetting("header_setup");
  const headerConfig = headerSettingRes?.data?.value ?? headerSettingRes?.value;
  const { data: basicInfoRes } = usePublicSiteSetting("basic_information");
  const basicInfo = basicInfoRes?.data?.value ?? basicInfoRes?.value;
  const { data: categoryMenuRes, isLoading: menuLoading } = useCategoryMenu();
  const categoryMenu = categoryMenuRes?.data ?? categoryMenuRes;
  const navItems: MenuItem[] = Array.isArray(categoryMenu) ? categoryMenu : [];
  // Images live on the category tree endpoint; the menu endpoint stays the source
  // of the hierarchy. If the tree fails, the menus simply render without images.
  const { data: categoryTreeRes } = useCategoryTree();
  const megaCategories = buildMegaTree(navItems, unwrapList(categoryTreeRes));

  const showSearchBar = headerConfig?.showSearchBar !== false;
  const searchPlaceholder = headerConfig?.searchPlaceholder;
  const cartCount = isClient ? items.length : 0;
  const cartTotal = isClient
    ? items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    : 0;
  const wishCount =
    isClient && Array.isArray(wishlistIds) ? wishlistIds.length : 0;
  const logo =
    basicInfo?.headerLogo || headerConfig?.logoUrl || "/images/logo/logo.png";
  const storeName = basicInfo?.siteName || "CartStacks Scale";

  const navLink = (href: string) =>
    `flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
      pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`))
        ? "border-primary text-primary"
        : "border-transparent text-text-secondary hover:border-primary/40 hover:text-primary"
    }`;

  const cartAction = () => (
    <button
      type="button"
      onClick={openCart}
      aria-label={
        cartCount ? `Open cart with ${cartCount} item types` : "Open cart"
      }
      className={`relative inline-flex min-h-11 items-center justify-center gap-2 rounded-xl transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${"px-3"}`}
    >
      <span className="relative flex h-6 w-6 items-center justify-center">
        <MdShoppingBag aria-hidden="true" className="text-[23px]" />
        {cartCount > 0 && (
          <span className="absolute -right-2 -top-1.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white ring-2 ring-[var(--store-header-background,#fff)]">
            {cartCount > 99 ? "99+" : cartCount}
          </span>
        )}
      </span>
      <span className="hidden flex-col items-start leading-tight xl:flex">
        <span className="text-[9px] font-semibold uppercase text-text-muted">
          Cart total
        </span>
        <span className="text-xs font-bold">
          ৳{cartTotal.toLocaleString("en-BD")}
        </span>
      </span>
    </button>
  );

  return (
    <header className="storefront-header fixed inset-x-0 top-0 z-60 border-b border-border-subtle shadow-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-5 lg:h-16 lg:gap-6 lg:px-6">
        <div className="flex shrink-0 items-center gap-1 lg:gap-3">
          <div className="lg:hidden">
            <MobileMenu
              categories={megaCategories}
              categoriesLoading={menuLoading}
              logo={logo}
              storeName={storeName}
              searchSlot={
                showSearchBar ? (
                  <SearchBox variant="home" placeholder={searchPlaceholder} className="w-full" />
                ) : null
              }
            />
          </div>
          <Link
            href="/"
            aria-label={storeName}
            className="flex min-w-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Image
              src={logo}
              alt={storeName}
              width={160}
              height={48}
              priority
              className="h-8 w-auto max-w-32 object-contain sm:max-w-40 lg:h-10"
            />
          </Link>
        </div>

        {showSearchBar && (
          <div className="hidden min-w-0 flex-1 lg:block lg:px-6">
            <SearchBox
              variant="home"
              placeholder={searchPlaceholder}
              className="mx-auto w-full max-w-2xl"
            />
          </div>
        )}

        <div className="ml-auto flex shrink-0 items-center justify-end gap-1 sm:gap-2 lg:ml-0">
          <Link
            href="/account"
            title={customer?.hasName ? customer.label : "My Account"}
            aria-label={
              customer?.hasName
                ? `${customer.label} - My account`
                : "My account"
            }
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-1.5 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-2"
          >
            <HeaderAccountAvatar
              image={customer?.image}
              sizeClass="h-7 w-7"
              iconClass="text-[27px]"
            />
            <span className="hidden max-w-32 flex-col items-start text-left leading-tight sm:flex">
              <span className="text-[9px] font-medium text-text-muted">
                Account
              </span>
              <span className="truncate text-xs font-semibold">
                {customer ? customer.label : "Sign in"}
              </span>
            </span>
          </Link>

          <Link
            href="/wishlist"
            aria-label={
              wishCount ? `Wishlist with ${wishCount} saved items` : "Wishlist"
            }
            title="Wishlist"
            className="relative hidden min-h-11 min-w-11 items-center justify-center rounded-xl transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
          >
            <MdFavoriteBorder aria-hidden="true" className="text-[23px]" />
            {wishCount > 0 && (
              <span className="absolute right-1 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-badge-discount px-1 text-[9px] font-bold text-white ring-2 ring-[var(--store-header-background,#fff)]">
                {wishCount > 99 ? "99+" : wishCount}
              </span>
            )}
          </Link>
          {cartAction()}
        </div>
      </div>

      {showSearchBar && (
        <div className="storefront-mobile-search border-t border-border-subtle px-3 py-2 sm:px-5 lg:hidden">
          <SearchBox
            variant="home"
            placeholder={searchPlaceholder}
            className="w-full"
          />
        </div>
      )}

      <nav
        aria-label="Main store navigation"
        className="storefront-navigation relative hidden h-11 border-t border-border-subtle lg:block"
      >
        <div className="mx-auto flex h-full max-w-7xl items-stretch justify-center gap-1 overflow-x-auto whitespace-nowrap px-3 sm:px-5 lg:px-6">
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={navLink("/")}
          >
            <MdHome aria-hidden="true" className="text-base" /> Home
          </Link>
          <Link
            href="/products"
            aria-current={pathname === "/products" ? "page" : undefined}
            className={navLink("/products")}
          >
            <MdCategory aria-hidden="true" className="text-base" /> All products
          </Link>
          <CategoryMegaMenu
            categories={megaCategories}
            loading={menuLoading}
            triggerClassName={navLink("/categories")}
          />
          {navItems.slice(0, NAV_CATEGORY_LIMIT).map((item) => (
            <Link
              key={item.slug}
              href={`/categories/${item.slug}`}
              aria-current={
                pathname === `/categories/${item.slug}` ? "page" : undefined
              }
              className={navLink(`/categories/${item.slug}`)}
            >
              {item.name}
            </Link>
          ))}
          <Link
            href="/flash-sale"
            aria-current={pathname === "/flash-sale" ? "page" : undefined}
            className={navLink("/flash-sale")}
          >
            <MdBolt aria-hidden="true" className="text-base" /> Flash deals
          </Link>
          <Link
            href="/shops"
            aria-current={pathname === "/shops" ? "page" : undefined}
            className={navLink("/shops")}
          >
            <MdStorefront aria-hidden="true" className="text-base" /> Shops
          </Link>
          <Link
            href="/campaign"
            aria-current={pathname === "/campaign" ? "page" : undefined}
            className={navLink("/campaign")}
          >
            <MdLocalShipping aria-hidden="true" className="text-base" />{" "}
            Campaign
          </Link>
          <Link
            href="/contact"
            aria-current={pathname === "/contact" ? "page" : undefined}
            className={navLink("/contact")}
          >
            <MdSupportAgent aria-hidden="true" className="text-base" /> Customer
            care
          </Link>
        </div>
      </nav>
    </header>
  );
}
