// Homepage layout model — shared by the public Homepage, the draft preview
// and the admin builder, so they can never drift apart.

export type HomeSectionType =
  | "hero"
  | "categories"
  | "flash-sale"
  | "campaign"
  | "best-selling"
  | "accessories"
  | "product-section"
  | "top-rated"
  | "category-tabs"
  | "trust-strip"
  | "shop-showcase"
  | "clearance"
  | "catalog-gateway"
  | "reviews"
  | "newsletter"
  | "offers-coupons"
  | "daily-deals"
  | "seasonal-collection"
  | "trending"
  | "community";

export type HomeSectionSettings = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface HomeSectionInstance {
  /** Stable unique id of THIS instance (never reused, new one on duplicate). */
  id: string;
  type: HomeSectionType;
  enabled: boolean;
  settings: HomeSectionSettings;
}

export interface HomeLayout {
  version: 1;
  /** Increments on every save; used to detect two editors overwriting each other. */
  revision: number;
  updatedAt?: string;
  publishedAt?: string;
  sections: HomeSectionInstance[];
}

export const HOME_LAYOUT_KEY = "homepage_layout"; // published (public)
export const HOME_LAYOUT_DRAFT_KEY = "homepage_layout_draft"; // draft (admin-only)
export const HOME_PREVIEW_PATH = "/homepage-preview";
