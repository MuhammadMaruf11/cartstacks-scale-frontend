// Content for the /docs page — the release status page for THIS project/client.
// Update this file for each release instead of editing the page markup, and
// keep it consistent with V1.0.0_RELEASE_NOTES.md / RELEASE_ROADMAP.md at the
// project root and with config/site.config.ts (appVersion).
//
// HISTORY NOTE: this page used to carry the release history, "completed
// feature" claims and roadmap of a PREVIOUS project/client (versions 1.0.0 and
// 1.0.1, Failed Delivery status, invoice download fix, Courier Automation…).
// None of that describes this client's project, so it was removed rather than
// presented as this client's V1 history. Never re-add history that did not
// actually happen for THIS project.
//
// RULES
//  - Nothing is "released", "approved" or "verified" until the owner says so.
//    Features that exist in code but have not been manually verified belong in
//    IMPLEMENTED_PENDING_VERIFICATION, never in a "completed" list.
//  - No invented dates, deployed versions, approvals, test results or backup
//    status. A release date is only added once a release really shipped.
//  - RELEASE PROCEDURE: when the owner approves the release (after manual
//    verification AND confirmed backup/restore readiness): set the entry's
//    status to "current" and add its real `date`; set RELEASE_APPROVED = true;
//    keep `appVersion` in config/site.config.ts equal to the version; move
//    only verified features out of IMPLEMENTED_PENDING_VERIFICATION; clear the
//    blockers that were actually resolved. Later releases follow the same
//    steps (patch = V1.0.x fixes, V1.1+ = significant improvements; a major
//    bump depends on real scope/compatibility, not on prompt/phase numbers).

export const STATUS = "Release candidate — not released, not approved";

// false until the owner has completed manual verification, confirmed
// backup/restore readiness and approved the release.
export const RELEASE_APPROVED = false;

export type ReleaseStatus = "current" | "candidate" | "released" | "planned";

export interface Release {
  version: string;
  status: ReleaseStatus;
  highlights?: string[];
  /** ISO date (YYYY-MM-DD) — ONLY for releases that actually shipped. */
  date?: string;
  summary?: string;
  notes: string[];
  knownLimitations?: string[];
  migrationNotes?: string[];
}

// Present in the code base, but NOT yet manually verified by the owner. This
// list describes what the code contains, not what has been confirmed working.
export const IMPLEMENTED_PENDING_VERIFICATION: { title: string; items: string[] }[] = [
  {
    title: "Storefront",
    items: [
      "Product catalog with variations and dynamic attributes, and an unlimited-depth category tree",
      "Product pages with image gallery and video (YouTube / direct video files), live price and stock updates",
      "Brand and Shop pages with filtering, search and SEO metadata; header product search",
      "Cart, Buy Now and checkout with delivery charges, coupons, flash sales and campaigns",
      "Customer accounts — registration, login, order history, tracking, invoice download, password reset",
      "Customer reviews (delivered orders only) and a wishlist (logged-in customers)",
      "FAQ and contact forms, newsletter subscription, popups/banners, policy pages",
      "SEO: page metadata, canonical URLs, robots.txt and a paginated sitemap",
    ],
  },
  {
    title: "Admin panel",
    items: [
      "Dashboard, reports and analytics",
      "Product, category, attribute, size chart, Brand and Shop management",
      "Inventory with stock history",
      "Order management across the order lifecycle, invoices and refunds/returns",
      "Customer management and review moderation",
      "Role-based access with database-driven permissions",
      "Media Center (Cloudinary) with in-use protection",
      "Site settings, page settings (header/footer, coupons, delivery, banners, popups, flash sales, campaigns, content)",
    ],
  },
];

// Open items that must be resolved by the owner before the release can be approved.
export const RELEASE_BLOCKERS: string[] = [
  "Manual verification of the features above has not been completed",
  "Production database backup and restore readiness has not been confirmed (no backup mechanism is configured in the repository)",
  "Database migrations must be reviewed for any database that already holds data — two historical migrations are destructive and only safe on an empty database",
  "Set the invoice seller details in the backend environment (INVOICE_SELLER_ADDRESS / _PHONE / _EMAIL; name defaults to “CartStacks Scale”) — there are no defaults, so unset lines are omitted from invoices and the PDF",
  "NEXT_PUBLIC_SITE_URL must be set in production for correct canonical links and sitemap",
];

export const KNOWN_LIMITATIONS: string[] = [
  "Payment gateway integrations (bKash, SSLCommerz) are not implemented — only configuration keys exist; payment status is recorded manually",
  "Reviews are limited to logged-in customers with a delivered order; there are no review photos, replies or e-mails",
  "Wishlist requires a customer account (there is no guest wishlist)",
  "Product video plays for YouTube links and direct video files; other video hosts open as a link",
  "Changing a Brand or Shop URL slug breaks the old address (no automatic redirect)",
  "Live price/stock updates reach open product pages when an admin changes a product, inventory or promotion; they do not fire at the exact moment a scheduled campaign or flash sale starts or ends, and they only reach clients connected to the same server instance",
  "A single sitemap file lists at most 50,000 URLs",
];

export const DATABASE_REQUIREMENTS: string[] = [
  "Apply migrations with the project's existing Prisma workflow (prisma migrate deploy) — never prisma migrate reset or db push on a production database",
  "Take and verify a database backup before every deployment; store it outside the production database host",
  "Run a restore test periodically to confirm that backups can actually be restored",
  "Migrations run automatically when the backend container starts, so the backup must be taken before deploying",
  "Details: backend/DATABASE_SAFETY_AND_BACKUP.md",
];

export const RELEASE_HISTORY: Release[] = [
  {
    version: "1.0.0-rc.1",
    status: "candidate",
    summary:
      "First V1 release candidate for this project. Not released and not approved — no release date has been set.",
    notes: [
      "Brand & Shop ecosystem, Media Center and granular role permissions",
      "Product video, customer reviews and wishlist",
      "Pre-V1 stabilization: public search access, error-response contract, live-update ordering, SEO base URL and sitemap coverage, Media Center reference protection, database-safety hardening",
    ],
    knownLimitations: ["See Known Limitations and Release Blockers above"],
    migrationNotes: [
      "Includes additive migrations 20261020010000_brand_shop_seo_fields and 20261101010000_reviews_and_wishlist. Back up the database first; see Database Requirements.",
    ],
  },
  {
    version: "1.0.x",
    status: "planned",
    summary: "Patch releases",
    notes: ["Fixes for issues found during client review (scope defined after review)"],
  },
  {
    version: "1.1.0",
    status: "planned",
    notes: ["Significant improvements requested during client review (to be scoped — not yet planned in detail)"],
  },
];
