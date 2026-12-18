// Stand-ins used ONLY by the MP09 browser harness (see mp09.browser.test.mjs header for what is real vs stubbed).
import { createElement, useSyncExternalStore } from "react";

// next/link, next/navigation
export const Link = ({ href, children, prefetch, ...p }) =>
  createElement("a", { href, ...p }, children);
const subscribe = (cb) => {
  addEventListener("popstate", cb);
  addEventListener("mp09-nav", cb);
  return () => {
    removeEventListener("popstate", cb);
    removeEventListener("mp09-nav", cb);
  };
};
export const usePathname = () =>
  useSyncExternalStore(
    subscribe,
    () => location.pathname,
    () => "/",
  );

// next/image: mirrors what next/image renders for `fill` (absolute, 100% x 100%, inset 0) and for fixed width/height.
export function Image({
  src,
  alt,
  fill,
  width,
  height,
  sizes,
  priority,
  className,
  style,
  ...rest
}) {
  const st = fill
    ? {
        position: "absolute",
        height: "100%",
        width: "100%",
        inset: 0,
        color: "transparent",
        ...style,
      }
    : { color: "transparent", ...style };
  return createElement("img", {
    src,
    alt,
    className,
    style: st,
    width: fill ? undefined : width,
    height: fill ? undefined : height,
    "data-nimg": fill ? "fill" : "1",
    ...rest,
  });
}

// js-cookie
export const Cookies = { get: () => (window.__loggedIn ? "token" : undefined) };

// zustand stores used by MobileBottomNav
const cartState = { items: [] };
export const useCartStore = (sel) =>
  sel({
    get items() {
      return window.__cartItems ?? cartState.items;
    },
  });
export const useCartDrawerStore = (sel) =>
  sel({
    open: () => {
      window.__cartOpened = (window.__cartOpened ?? 0) + 1;
    },
  });

// ProductsCard's heavy collaborators
export const QuickViewModal = () => null;
export const WishlistButton = ({ className }) =>
  createElement(
    "button",
    { type: "button", className, "aria-label": "wishlist" },
    "♡",
  );
export const useProductCardPurchase = () => ({
  onPurchase() {},
  label: "Add to Cart",
  disabled: false,
  busy: false,
  quickViewOpen: false,
  closeQuickView() {},
});
export const BuyText = () => "Buy Now";
export const HomeIcon = ({ name, className }) =>
  createElement("span", { className, "data-icon": name });
// MINI PHASE 14B - the product-event beacon is network/consent code, not layout: no-op stand-ins.
export const trackProductClick = () => false;
export const trackProductAddToCart = () => false;
