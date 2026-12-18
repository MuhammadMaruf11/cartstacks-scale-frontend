// Recommended image dimensions per upload PURPOSE (not a global rule). Values
// follow how the storefront actually renders each image (see MP09 ratios):
// product tiles are square, covers/popups/section banners are 16:9 (`aspect-video`,
// object-cover), the homepage hero banner is 1688 × 480 (~3.5167:1), logos are
// small wide marks, social images are 1.91:1.
// Specs are advisory hints only — they never block an upload.

export interface ImageSpec {
  /** short purpose label, used in aria text */
  label: string;
  /** recommended pixel size; omitted when the image has no fixed frame */
  width?: number;
  height?: number;
  /** human aspect ratio, e.g. "16:9", or "Flexible" */
  ratio: string;
  /** one short sentence of extra guidance */
  note?: string;
}

export const IMAGE_SPECS = {
  heroBanner: { label: "Hero banner", width: 1688, height: 480, ratio: "3.5167:1", note: "Shown full-width in the home slider; sides are cropped (centred) on small screens, so keep key content in the middle." },
  campaignBanner: { label: "Campaign banner", width: 1600, height: 900, ratio: "16:9", note: "Shown on the home page and the campaign page." },
  popup: { label: "Popup image", width: 1280, height: 720, ratio: "16:9" },
  aboutHero: { label: "About hero image", width: 1600, height: 900, ratio: "16:9" },
  homeBanner: { label: "Section banner", width: 1600, height: 900, ratio: "16:9" },
  homeCard: { label: "Card image", width: 1280, height: 720, ratio: "16:9" },
  headerLogo: { label: "Header logo", width: 400, height: 144, ratio: "25:9", note: "Shown about 100×36 px; transparent PNG/WebP works best." },
  footerLogo: { label: "Footer logo", width: 400, height: 144, ratio: "25:9", note: "Transparent PNG/WebP works best." },
  favicon: { label: "Favicon", width: 512, height: 512, ratio: "1:1", note: "Simple square mark; PNG recommended." },
  seoImage: { label: "Social / SEO image", width: 1200, height: 630, ratio: "1.91:1", note: "Used for link previews on social networks." },
  productImage: { label: "Product image", width: 1000, height: 1000, ratio: "1:1", note: "Product cards are square; keep the subject centred." },
  variantImage: { label: "Variant image", width: 1000, height: 1000, ratio: "1:1" },
  swatch: { label: "Swatch image", width: 128, height: 128, ratio: "1:1" },
  categoryImage: { label: "Category image", width: 512, height: 512, ratio: "1:1", note: "Shown as a small square tile." },
  brandLogo: { label: "Brand logo", width: 400, height: 200, ratio: "2:1", note: "Centred on a white card; transparent background works best." },
  shopLogo: { label: "Shop logo", width: 400, height: 400, ratio: "1:1" },
  shopCover: { label: "Shop cover", width: 1280, height: 720, ratio: "16:9", note: "Shown on the shops list card." },
  shopBanner: { label: "Shop banner", width: 1600, height: 900, ratio: "16:9", note: "Hero image on the shop page." },
  sizeChart: { label: "Size chart", width: 1200, ratio: "Flexible", note: "Min. 1200 px wide so the text stays readable; any height." },
  media: { label: "Media image", ratio: "Flexible", note: "Stored at original size; use at least 1200 px on the long side." },
  generic: { label: "Image", ratio: "Flexible" },
} as const satisfies Record<string, ImageSpec>;

export type ImageSpecKey = keyof typeof IMAGE_SPECS;

export function resolveImageSpec(spec: ImageSpecKey | ImageSpec | undefined): ImageSpec {
  if (!spec) return IMAGE_SPECS.generic;
  return typeof spec === "string" ? IMAGE_SPECS[spec] : spec;
}

/** "1688 × 480 px" | "min. 1200 px wide" | "" */
export function formatSpecSize(spec: ImageSpec): string {
  if (spec.width && spec.height) return `${spec.width} × ${spec.height} px`;
  if (spec.width) return `${spec.width} px wide`;
  return "";
}

/** CSS aspect-ratio value for the preview frame ("16 / 9"), or undefined for flexible. */
export function specAspectCss(spec: ImageSpec): string | undefined {
  if (spec.width && spec.height) return `${spec.width} / ${spec.height}`;
  return undefined;
}

/** Tallest a full-card upload preview may be (px). Every spec keeps this cap except the hero banner (see previewFrameStyle). */
export const PREVIEW_MAX_HEIGHT = 260;

export interface PreviewFrameStyle {
  aspectRatio?: string;
  maxWidth?: number;
  maxHeight?: number;
}

/**
 * Style of the full-card preview FRAME (MINI PHASE 00D-A, D1).
 * - heroBanner: the frame keeps the EXACT 1688:480 ratio at every width. A max-height on a width:100% frame would cut the height
 *   while the width stays full (a different effective ratio), so the cap is applied to the WIDTH instead:
 *   floor(260 * 1688 / 480) = 914px  ->  at most 914 x 259.9, same visual maximum as before, never distorted. Narrower
 *   (mobile) containers scale by width as before.
 * - every other spec / flexible image: unchanged (aspect-ratio + maxHeight 260).
 */
export function previewFrameStyle(spec: ImageSpecKey | ImageSpec | undefined): PreviewFrameStyle {
  const s = resolveImageSpec(spec);
  const aspectRatio = specAspectCss(s);
  if (aspectRatio && s === IMAGE_SPECS.heroBanner && s.width && s.height) {
    return { aspectRatio, maxWidth: Math.floor((PREVIEW_MAX_HEIGHT * s.width) / s.height) };
  }
  return { aspectRatio, maxHeight: PREVIEW_MAX_HEIGHT };
}

/** Full one-line hint: "Recommended: 1688 × 480 px · 3.5167:1 · JPG, PNG, … · max 5 MB". */
export function specSummary(spec: ImageSpec, formatHint: string): string {
  const size = formatSpecSize(spec);
  return ["Recommended:", [size, spec.ratio === "Flexible" ? "flexible ratio" : `${spec.ratio} ratio`].filter(Boolean).join(" · "), "·", formatHint].join(" ");
}
