// Small shared types plus the few purely presentational constants the
// Homepage still needs (generic reassurance tiles and the hero's built-in
// fallback slides, shown only when no banner is configured). Everything else
// on the Homepage is read from the real APIs — no demo products, shops,
// reviews, coupons or counts live here.

export type BadgeTone =
  | "discount"
  | "new"
  | "featured"
  | "flash"
  | "amber"
  | "purple"
  | "blue"
  | "emerald"
  | "teal"
  | "tertiary"
  | "secondary"
  | "dark";

export interface ShowcaseBadge {
  text: string;
  tone: BadgeTone;
  /** tl = top-left, bl = bottom-left of the product image */
  pos: "tl" | "bl";
}

export type TrustTheme = "orange" | "emerald" | "blue" | "purple";

export const deliveryTrustItems: { icon: string; theme: TrustTheme; title: string; text: string }[] = [
  { icon: "local_shipping", theme: "orange", title: "Home Delivery", text: "Delivered to your door" },
  { icon: "assignment_return", theme: "emerald", title: "Returns & Refunds", text: "See our refund policy" },
  { icon: "verified", theme: "blue", title: "Registered Shops", text: "Products sold by listed shops" },
  { icon: "support_agent", theme: "purple", title: "Customer Care", text: "Reach us from the contact page" },
];

export const guaranteeTrustItems: { icon: string; theme: TrustTheme; title: string; text: string }[] = [
  { icon: "local_shipping", theme: "orange", title: "Home Delivery", text: "Delivered to your door" },
  { icon: "verified_user", theme: "blue", title: "Registered Shops", text: "Products sold by listed shops" },
  { icon: "assignment_return", theme: "emerald", title: "Returns & Refunds", text: "See our refund policy" },
  { icon: "security", theme: "purple", title: "Secure Checkout", text: "Review your order before paying" },
];

/** Captions used by the hero slider's built-in fallback slides only (no button: the whole slide is the link). */
export const heroFallbackSlides = [
  { id: "1", image: "/images/bg/hero-1.jpg", title: "Welcome to Our Store", subtitle: "Discover our latest products and offers" },
  { id: "2", image: "/images/bg/hero-2.jpg", title: "Flash Deals", subtitle: "Browse our current flash deals" },
  { id: "3", image: "/images/bg/hero-3.jpg", title: "Latest Collections", subtitle: "Explore our latest collections" },
];
