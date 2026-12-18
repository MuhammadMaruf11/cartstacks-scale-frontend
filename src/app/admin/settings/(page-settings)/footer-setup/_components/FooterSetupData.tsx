export interface FooterLinkItem {
  id: string;
  name: string;
  path: string;
}

export interface FooterConfig {
  logoText: string;
  address: string;
  phone: string;
  email: string;
  appDownloadTitle: string;
  googlePlayImg: string;
  copyright: string;
  customerService: FooterLinkItem[];
  company: FooterLinkItem[];
}

export const FOOTER_SETUP_DATA: FooterConfig = {
  logoText: "CartStacks Scale",
  // Contact details intentionally empty: the storefront footer falls back to
  // the verified seller configuration (backend INVOICE_SELLER_*), and lines
  // with no value are simply not rendered. Never hard-code contacts here.
  address: "",
  phone: "",
  email: "",
  appDownloadTitle: "Download our app now from stores",
  googlePlayImg: "/images/playstore.png",
  copyright: "© CartStacks Scale. All rights reserved.",
  customerService: [
    { id: "cs-1", name: "Contact", path: "/contact" },
    // "/faq" and "/blogs" were broken — real FAQ route is /queries, and
    // there is no blog feature/page anywhere in this app to link to (not
    // building one now per V1 scope; removed rather than pointing at a
    // 404 or inventing a page).
    { id: "cs-2", name: "Questions and Queries", path: "/queries" },
  ],
  company: [
    { id: "co-1", name: "About Us", path: "/about" },
    // These four previously pointed at "/privacy-policy", "/terms" (this
    // one was already correct), "/booking-policy", "/refund-policy" — none
    // of which are real routes (the actual pages are /privacy, /booking,
    // /refund) — every visitor clicking them hit a 404.
    { id: "co-2", name: "Privacy Policy", path: "/privacy" },
    { id: "co-3", name: "Terms and conditions", path: "/terms" },
    { id: "co-4", name: "Booking Policy", path: "/booking" },
    { id: "co-5", name: "Return and Refund Policy", path: "/refund" },
  ],
};
