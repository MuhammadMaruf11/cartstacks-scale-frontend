import type {
  HomeLayout,
  HomeSectionInstance,
  HomeSectionSettings,
  HomeSectionType,
} from "./types";

// ---------------------------------------------------------------------------
// Section registry: the single list of section types the Homepage supports.
// It is plain data (no React) so the public renderer, the preview and the
// admin builder all read the same definitions.
// ---------------------------------------------------------------------------

export type FieldKind =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "switch"
  | "category"
  | "products"
  | "shops"
  | "banners"
  | "items"
  | "coupons"
  | "image"
  | "datetime"
  | "cards";

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  help?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  placeholder?: string;
  /** Only show when another setting has one of these values. */
  showIf?: { key: string; in: string[] };
}

export interface SectionDef {
  type: HomeSectionType;
  label: string;
  description: string;
  /** false = only one instance makes sense (it shows one active record). */
  allowMultiple: boolean;
  multipleNote?: string;
  /** Existing admin screen that manages the underlying data, if any. */
  manageHref?: string;
  manageLabel?: string;
  defaults: HomeSectionSettings;
  fields: FieldDef[];
}

export const PRODUCT_SORT_OPTIONS = [
  { value: "default", label: "Default order" },
  { value: "newest", label: "Recently updated" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name_asc", label: "Name A–Z" },
];

export const PRODUCT_SOURCE_OPTIONS = [
  { value: "new-collection", label: "New arrivals" },
  { value: "featured", label: "Featured products" },
  { value: "best-selling", label: "Best selling" },
  { value: "accessories", label: "Accessories" },
  { value: "category", label: "A category (and its sub-categories)" },
  { value: "selected", label: "Hand-picked products" },
];

export const CLEARANCE_SOURCE_OPTIONS = [
  { value: "auto", label: "Automatic: every discounted product" },
  { value: "selected", label: "Hand-picked (only those that are discounted)" },
];

export const TRENDING_SOURCE_OPTIONS = [
  { value: "auto", label: "Automatic — best sellers of the last 30 days" },
  { value: "selected", label: "Hand-picked products" },
];

export const DEAL_SOURCE_OPTIONS = [
  { value: "selected", label: "Hand-picked products" },
  { value: "flash-sale", label: "Products of the active flash sale" },
];

const bannerFields = (): FieldDef[] => [
  { key: "bannerImage", label: "Banner image (optional)", kind: "image", help: "Shown above the products." },
  { key: "bannerLink", label: "Banner link", kind: "text", placeholder: "/products or https://…", help: "Site path or http(s) link." },
  { key: "buttonLabel", label: "Banner button text (optional)", kind: "text", placeholder: "Leave empty for no button" },
];

export const TRUST_ICON_OPTIONS = [
  { value: "local_shipping", label: "Delivery truck" },
  { value: "assignment_return", label: "Returns" },
  { value: "verified", label: "Verified" },
  { value: "verified_user", label: "Shield check" },
  { value: "security", label: "Security" },
  { value: "support_agent", label: "Support" },
  { value: "payments", label: "Payments" },
];

export const TRUST_THEME_OPTIONS = [
  { value: "orange", label: "Orange" },
  { value: "emerald", label: "Green" },
  { value: "blue", label: "Blue" },
  { value: "purple", label: "Purple" },
];

const title = (label: string, placeholder?: string): FieldDef => ({
  key: "title",
  label,
  kind: "text",
  placeholder,
});
const subtitle: FieldDef = { key: "subtitle", label: "Subtitle", kind: "text" };
const limit = (help?: string): FieldDef => ({
  key: "limit",
  label: "Maximum items",
  kind: "number",
  min: 1,
  max: 60,
  help: help ?? "Leave empty to show every matching item (up to 60).",
});
const sort: FieldDef = {
  key: "sort",
  label: "Order",
  kind: "select",
  options: PRODUCT_SORT_OPTIONS,
};

// Optional per-section hand-picked override for the automatic product sections.
const PICK_OVERRIDE: FieldDef = {
  key: "products",
  label: "Hand-picked products (optional)",
  kind: "products",
  help: "Leave empty to use the automatic source. When products are picked, only these are shown, in the order listed.",
};

export const DEFAULT_TRUST_DELIVERY = [
  { icon: "local_shipping", theme: "orange", title: "Home Delivery", text: "Delivered to your door" },
  { icon: "assignment_return", theme: "emerald", title: "Returns & Refunds", text: "See our refund policy" },
  { icon: "verified", theme: "blue", title: "Registered Shops", text: "Products sold by listed shops" },
  { icon: "support_agent", theme: "purple", title: "Customer Care", text: "Reach us from the contact page" },
];
export const DEFAULT_TRUST_GUARANTEE = [
  { icon: "local_shipping", theme: "orange", title: "Home Delivery", text: "Delivered to your door" },
  { icon: "verified_user", theme: "blue", title: "Registered Shops", text: "Products sold by listed shops" },
  { icon: "assignment_return", theme: "emerald", title: "Returns & Refunds", text: "See our refund policy" },
  { icon: "security", theme: "purple", title: "Secure Checkout", text: "Review your order before paying" },
];

export const SECTION_DEFS: Record<HomeSectionType, SectionDef> = {
  hero: {
    type: "hero",
    label: "Hero Slider",
    description: "Large banner slider at the top of the page.",
    allowMultiple: false,
    multipleNote: "The slider shows the active banners, so a second copy would be identical.",
    manageHref: "/admin/settings/banner",
    manageLabel: "Manage banners",
    defaults: { maxBanners: null, banners: [] },
    fields: [
      { key: "banners", label: "Banners to show", kind: "banners", help: "Pick banners in the order to show them. Empty = every active banner. Inactive banners are never shown." },
      { key: "maxBanners", label: "Maximum banners", kind: "number", min: 1, help: "Leave empty to show every active banner." },
    ],
  },
  categories: {
    type: "categories",
    label: "Category Strip",
    description: "Scrolling strip of category shortcuts.",
    allowMultiple: true,
    manageHref: "/admin/products/categories",
    manageLabel: "Manage categories",
    defaults: { title: "Featured Categories", parentCategoryId: null, limit: null },
    fields: [
      title("Title"),
      { key: "parentCategoryId", label: "Show children of", kind: "category", help: "Leave empty to show the top-level categories." },
      limit(),
    ],
  },
  "flash-sale": {
    type: "flash-sale",
    label: "Flash Sale",
    description: "The active flash sale with countdown and its products.",
    allowMultiple: false,
    multipleNote: "There is only one active flash sale at a time.",
    manageHref: "/admin/settings/flash-sale",
    manageLabel: "Manage flash sales",
    defaults: { title: "", limit: 6 },
    fields: [
      { key: "title", label: "Title override", kind: "text", help: "Leave empty to use the sale's own title." },
      limit("Number of sale products to show."),
    ],
  },
  campaign: {
    type: "campaign",
    label: "Campaign Banner",
    description: "The active campaign's banner and products.",
    allowMultiple: false,
    multipleNote: "There is only one active campaign at a time.",
    manageHref: "/admin/settings/campaign",
    manageLabel: "Manage campaigns",
    defaults: { title: "", subtitle: "Grand savings festival • Limited time deals", limit: 12 },
    fields: [
      { key: "title", label: "Title override", kind: "text", help: "Leave empty to use the campaign's own name." },
      subtitle,
      limit("Number of campaign products to show."),
    ],
  },
  "best-selling": {
    type: "best-selling",
    label: "Best Selling",
    description: "Products flagged as best sellers.",
    allowMultiple: true,
    manageHref: "/admin/products/best-selling",
    manageLabel: "Manage best sellers",
    defaults: { title: "Best Selling Products", subtitle: "Highest volume products loved by thousands", products: [], limit: null, sort: "default" },
    fields: [title("Title"), subtitle, PICK_OVERRIDE, limit(), sort],
  },
  accessories: {
    type: "accessories",
    label: "Accessories",
    description: "Products in categories whose name contains “accessor”.",
    allowMultiple: true,
    defaults: { title: "Accessories", subtitle: "Highest volume products loved by thousands", products: [], limit: null, sort: "default" },
    fields: [title("Title"), subtitle, PICK_OVERRIDE, limit(), sort],
  },
  "product-section": {
    type: "product-section",
    label: "Product Collection",
    description: "A product rail from any source: new arrivals, featured, a category or hand-picked products.",
    allowMultiple: true,
    manageHref: "/admin/products/list",
    manageLabel: "Manage products",
    defaults: { title: "New Collection", source: "new-collection", categoryId: null, products: [], limit: null, sort: "default" },
    fields: [
      title("Title"),
      { key: "source", label: "Product source", kind: "select", options: PRODUCT_SOURCE_OPTIONS },
      { key: "categoryId", label: "Category", kind: "category", showIf: { key: "source", in: ["category"] } },
      { key: "products", label: "Products", kind: "products", showIf: { key: "source", in: ["selected"] }, help: "Shown in the order you pick them." },
      limit(),
      sort,
    ],
  },
  "top-rated": {
    type: "top-rated",
    label: "Top Rated",
    description: "Products ranked by their real customer reviews.",
    allowMultiple: true,
    defaults: { title: "Top Rated Products", subtitle: "Highest rated by customers", products: [], limit: 12 },
    fields: [
      title("Title"),
      subtitle,
      {
        key: "products",
        label: "Hand-picked products (optional)",
        kind: "products",
        help: "Leave empty to rank products automatically by real customer reviews. When products are picked, only these are shown (in your order) and only if they have reviews.",
      },
      limit(),
    ],
  },
  "category-tabs": {
    type: "category-tabs",
    label: "Category-wise Products",
    description: "Tabs of categories, each with its own product rail.",
    allowMultiple: true,
    manageHref: "/admin/products/categories",
    manageLabel: "Manage categories",
    defaults: { title: "Category-wise Products", subtitle: "Browse products across our categories", maxTabs: 8, limit: null },
    fields: [
      title("Title"),
      subtitle,
      { key: "maxTabs", label: "Maximum tabs", kind: "number", min: 1 },
      limit("Maximum products per tab."),
    ],
  },
  "trust-strip": {
    type: "trust-strip",
    label: "Trust Strip",
    description: "A row of short reassurance tiles (delivery, returns, support…).",
    allowMultiple: true,
    defaults: { items: DEFAULT_TRUST_DELIVERY },
    fields: [{ key: "items", label: "Tiles", kind: "items" }],
  },
  "shop-showcase": {
    type: "shop-showcase",
    label: "Shop Showcase (Moto House)",
    description: "Real shops, each with its cover and products.",
    allowMultiple: true,
    manageHref: "/admin/products/stores",
    manageLabel: "Manage shops",
    defaults: { title: "", subtitle: "", shops: [], limit: 7 },
    fields: [
      { key: "title", label: "Section title (optional)", kind: "text", help: "Leave empty for no heading." },
      subtitle,
      { key: "shops", label: "Shops", kind: "shops", help: "Leave empty to show the first shops automatically." },
      limit("Maximum shops (when none are picked)."),
    ],
  },
  clearance: {
    type: "clearance",
    label: "Clearance",
    description: "Products currently priced below their regular price.",
    allowMultiple: true,
    defaults: { title: "Clearance Sale", subtitle: "Products currently priced below their regular price", source: "auto", products: [], bannerImage: "", bannerLink: "", buttonLabel: "", limit: 12 },
    manageHref: "/admin/products/list",
    manageLabel: "Manage products and prices",
    fields: [
      title("Title"),
      subtitle,
      { key: "source", label: "Products", kind: "select", options: CLEARANCE_SOURCE_OPTIONS },
      { key: "products", label: "Hand-picked products", kind: "products", showIf: { key: "source", in: ["selected"] }, help: "Shown in the order you pick them. A product only appears while its price is below its regular price." },
      ...bannerFields(),
      limit(),
    ],
  },
  "catalog-gateway": {
    type: "catalog-gateway",
    label: "Catalog Gateway",
    description: "“Browse all products” call-to-action with category chips.",
    allowMultiple: true,
    defaults: {
      title: "All Products Showcase",
      text: "Browse the full catalog from all of our shops",
      buttonLabel: "Explore All Products",
      chipCount: 4,
    },
    fields: [
      title("Title"),
      { key: "text", label: "Text", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
      { key: "chipCount", label: "Category chips", kind: "number", min: 0 },
    ],
  },
  reviews: {
    type: "reviews",
    label: "Verified Customer Reviews",
    description: "Real, moderated verified-purchase reviews.",
    allowMultiple: true,
    defaults: { title: "Verified Customer Reviews", limit: 4 },
    fields: [title("Title"), limit()],
  },
  newsletter: {
    type: "newsletter",
    label: "Newsletter",
    description: "Email signup banner (posts to the existing subscribers list).",
    allowMultiple: false,
    multipleNote: "One signup banner is enough.",
    manageHref: "/admin/settings/subscribers",
    manageLabel: "View subscribers",
    defaults: {
      title: "Stay in the loop",
      text: "Subscribe to hear about our latest products and offers.",
    },
    fields: [title("Title"), { key: "text", label: "Text", kind: "textarea" }],
  },
  "offers-coupons": {
    type: "offers-coupons",
    label: "Exclusive Offers & Coupons",
    description: "Real coupons you pick. Inactive, expired, used-up and customer-specific coupons never appear.",
    allowMultiple: true,
    manageHref: "/admin/settings/coupon",
    manageLabel: "Manage coupons",
    defaults: { title: "Exclusive Offers & Coupons", subtitle: "", coupons: [], limit: 6 },
    fields: [
      title("Title"),
      subtitle,
      { key: "coupons", label: "Coupons", kind: "coupons", help: "Shown in the order you pick them." },
      limit("Maximum coupons to show."),
    ],
  },
  "daily-deals": {
    type: "daily-deals",
    label: "Daily Deals",
    description: "A deals rail from hand-picked products or the active flash sale. Use the schedule for the deal window.",
    allowMultiple: true,
    manageHref: "/admin/settings/flash-sale",
    manageLabel: "Manage flash sales",
    defaults: { title: "Daily Deals", subtitle: "", source: "selected", products: [], bannerImage: "", bannerLink: "", buttonLabel: "", limit: 12, sort: "default" },
    fields: [
      title("Title"),
      subtitle,
      { key: "source", label: "Products", kind: "select", options: DEAL_SOURCE_OPTIONS },
      { key: "products", label: "Products", kind: "products", showIf: { key: "source", in: ["selected"] }, help: "Shown in the order you pick them." },
      ...bannerFields(),
      limit(),
      { ...sort, showIf: { key: "source", in: ["selected"] } },
    ],
  },
  "seasonal-collection": {
    type: "seasonal-collection",
    label: "Seasonal Collection",
    description: "A themed collection with its own banner, link and hand-picked products.",
    allowMultiple: true,
    manageHref: "/admin/products/list",
    manageLabel: "Manage products",
    defaults: { title: "Seasonal Collection", subtitle: "", products: [], bannerImage: "", bannerLink: "", buttonLabel: "", limit: 12, sort: "default" },
    fields: [
      title("Title"),
      subtitle,
      { key: "products", label: "Products", kind: "products", help: "Shown in the order you pick them." },
      ...bannerFields(),
      limit(),
      sort,
    ],
  },
  trending: {
    type: "trending",
    label: "Trending Products",
    description: "Products customers are buying right now (real orders of the last 30 days), or a hand-picked list.",
    allowMultiple: true,
    manageHref: "/admin/orders",
    manageLabel: "View orders",
    defaults: { title: "Trending Now", subtitle: "Popular this month", source: "auto", products: [], limit: 12 },
    fields: [
      title("Title"),
      subtitle,
      { key: "source", label: "Products", kind: "select", options: TRENDING_SOURCE_OPTIONS },
      { key: "products", label: "Products", kind: "products", showIf: { key: "source", in: ["selected"] }, help: "Shown in the order you pick them." },
      limit("Automatic mode lists the best sellers of the last 30 days; products that sold nothing are never shown."),
    ],
  },
  community: {
    type: "community",
    label: "Community",
    description: "Heading plus cards with image, text and a link. Nothing is hardcoded; empty means hidden.",
    allowMultiple: true,
    defaults: { title: "Community", text: "", cards: [] },
    fields: [
      title("Title"),
      { key: "text", label: "Description", kind: "textarea" },
      { key: "cards", label: "Cards", kind: "cards", help: "Shown in the order listed." },
    ],
  },
};

// Every section can be limited to a time window. Outside it the live storefront skips the section.
const SCHEDULE_FIELDS: FieldDef[] = [
  { key: "startAt", label: "Show from (optional)", kind: "datetime", help: "Empty = visible immediately." },
  { key: "endAt", label: "Hide after (optional)", kind: "datetime", help: "Empty = never ends. Local time of your browser." },
];
(Object.values(SECTION_DEFS) as SectionDef[]).forEach((d) => {
  d.fields = [...d.fields, ...SCHEDULE_FIELDS];
});

export const SECTION_TYPES = Object.keys(SECTION_DEFS) as HomeSectionType[];

export const newSectionId = (type: string) => {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${type}-${rand}`;
};

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function createSection(
  type: HomeSectionType,
  overrides?: HomeSectionSettings,
): HomeSectionInstance {
  return {
    id: newSectionId(type),
    type,
    enabled: true,
    settings: { ...clone(SECTION_DEFS[type].defaults), ...(overrides ?? {}) },
  };
}

export function duplicateSection(s: HomeSectionInstance): HomeSectionInstance {
  return {
    id: newSectionId(s.type),
    type: s.type,
    enabled: s.enabled,
    settings: clone(s.settings),
  };
}

/**
 * Turn stored JSON into a safe layout: unknown section types and malformed
 * entries are dropped, ids are made unique, missing settings get defaults.
 * Returns null when the value is not a usable layout at all.
 */
export function sanitizeLayout(raw: unknown): HomeLayout | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.sections)) return null;

  const seen = new Set<string>();
  const sections: HomeSectionInstance[] = [];
  for (const item of r.sections) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    const type = s.type as HomeSectionType;
    if (!SECTION_DEFS[type]) continue;
    let id = typeof s.id === "string" && s.id ? s.id : newSectionId(type);
    if (seen.has(id)) id = newSectionId(type);
    seen.add(id);
    const settings =
      s.settings && typeof s.settings === "object" && !Array.isArray(s.settings)
        ? (s.settings as HomeSectionSettings)
        : {};
    sections.push({
      id,
      type,
      enabled: s.enabled !== false,
      settings: { ...clone(SECTION_DEFS[type].defaults), ...settings },
    });
  }
  return {
    version: 1,
    revision: typeof r.revision === "number" ? r.revision : 0,
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
    publishedAt: typeof r.publishedAt === "string" ? r.publishedAt : undefined,
    sections,
  };
}
