import { safeCssColor } from "@/lib/safeCssColor";

export const STOREFRONT_APPEARANCE_DEFAULTS = {
  // Keep the original 16 theme_colors roles and their persisted field names.
  primaryColor: "#000000", secondaryColor: "#171717", tertiaryColor: "#006c49",
  backgroundPrimaryColor: "#ffffff", backgroundSecondaryColor: "#f8fafc",
  textPrimaryColor: "#171717", textSecondaryColor: "#475569", textMutedColor: "#64748b",
  surfaceMutedColor: "#f1f5f9", borderColor: "#e2e8f0", discountColor: "#dc2626",
  flashSaleColor: "#ea580c", successColor: "#16a34a", warningColor: "#d97706",
  errorColor: "#dc2626", infoColor: "#0284c7",
  // Typography uses only the fonts already bundled by the application.
  fontFamily: "geist", headingWeight: 700, bodyWeight: 400,
  baseFontSize: 16, headingScale: 1.15, bodyLineHeight: 1.55,
  // Buttons and cards
  buttonRadius: 10, buttonSize: "comfortable", buttonHoverBrightness: 0.92,
  cardBackground: "#ffffff", cardBorderVisible: true, cardRadius: 14,
  cardShadow: "subtle", cardImageRatio: "square", cardContentSpacing: 12,
  // Badge and form appearance
  newBadgeColor: "#16a34a", featuredBadgeColor: "#171717", badgeRadius: 6, badgeFontWeight: 700,
  inputBackground: "#ffffff", inputBorder: "#e2e8f0", inputText: "#171717",
  inputFocus: "#000000", inputPlaceholder: "#64748b", inputRadius: 8,
  // Navigation and footer
  headerBackground: "#ffffff", headerText: "#171717", navBackground: "#ffffff",
  navActive: "#000000", mobileNavBackground: "#ffffff", mobileNavActive: "#000000",
  footerBackground: "#f8fafc", footerText: "#475569",
  // Layout and global surface presets
  contentMaxWidth: 1280, sectionSpacing: 48, productGridGap: 20, cardGap: 16,
  radiusPreset: "comfortable", surfacePreset: "clean", shadowPreset: "subtle",
} as const;

export type StorefrontAppearance = typeof STOREFRONT_APPEARANCE_DEFAULTS;

export const STOREFRONT_CSS_PROPERTIES: Record<keyof StorefrontAppearance, string> = {
  primaryColor: "--color-primary", secondaryColor: "--color-secondary", tertiaryColor: "--color-tertiary",
  backgroundPrimaryColor: "--color-background", backgroundSecondaryColor: "--color-background-secondary",
  textPrimaryColor: "--color-foreground", textSecondaryColor: "--color-text-secondary", textMutedColor: "--color-text-muted",
  surfaceMutedColor: "--color-surface-muted", borderColor: "--color-border-subtle", discountColor: "--color-badge-discount",
  flashSaleColor: "--color-badge-flash", successColor: "--color-success", warningColor: "--color-warning",
  errorColor: "--color-error", infoColor: "--color-info",
  fontFamily: "--store-font-family", headingWeight: "--store-heading-weight", bodyWeight: "--store-body-weight",
  baseFontSize: "--store-base-font-size", headingScale: "--store-heading-scale", bodyLineHeight: "--store-body-line-height",
  buttonRadius: "--store-button-radius", buttonSize: "--store-button-size", buttonHoverBrightness: "--store-button-hover-brightness",
  cardBackground: "--store-card-background", cardBorderVisible: "--store-card-border-visible", cardRadius: "--store-card-radius",
  cardShadow: "--store-card-shadow-value", cardImageRatio: "--store-card-image-ratio", cardContentSpacing: "--store-card-content-spacing",
  newBadgeColor: "--store-new-badge-color", featuredBadgeColor: "--store-featured-badge-color", badgeRadius: "--store-badge-radius",
  badgeFontWeight: "--store-badge-font-weight", inputBackground: "--store-input-background", inputBorder: "--store-input-border",
  inputText: "--store-input-text", inputFocus: "--store-input-focus", inputPlaceholder: "--store-input-placeholder",
  inputRadius: "--store-input-radius", headerBackground: "--store-header-background", headerText: "--store-header-text",
  navBackground: "--store-nav-background", navActive: "--store-nav-active", mobileNavBackground: "--store-mobile-nav-background",
  mobileNavActive: "--store-mobile-nav-active", footerBackground: "--store-footer-background", footerText: "--store-footer-text",
  contentMaxWidth: "--store-content-max-width", sectionSpacing: "--store-section-spacing", productGridGap: "--store-product-grid-gap",
  cardGap: "--store-card-gap", radiusPreset: "--store-radius-preset", surfacePreset: "--store-surface-preset", shadowPreset: "--store-shadow-preset",
};
const COLOR_FIELDS = new Set([
  "primaryColor", "secondaryColor", "tertiaryColor", "backgroundPrimaryColor", "backgroundSecondaryColor",
  "textPrimaryColor", "textSecondaryColor", "textMutedColor", "surfaceMutedColor", "borderColor", "discountColor",
  "flashSaleColor", "successColor", "warningColor", "errorColor", "infoColor", "cardBackground", "newBadgeColor",
  "featuredBadgeColor", "inputBackground", "inputBorder", "inputText", "inputFocus", "inputPlaceholder",
  "headerBackground", "headerText", "navBackground", "navActive", "mobileNavBackground", "mobileNavActive", "footerBackground", "footerText",
]);
const ENUMS: Record<string, string[]> = {
  fontFamily: ["geist", "system"], buttonSize: ["compact", "comfortable", "large"], cardShadow: ["none", "subtle", "medium", "strong"],
  cardImageRatio: ["square", "portrait", "landscape", "natural"], radiusPreset: ["sharp", "comfortable", "rounded"],
  surfacePreset: ["clean", "outlined", "soft"], shadowPreset: ["none", "subtle", "medium", "strong"],
};
const RANGES: Record<string, [number, number, string]> = {
  headingWeight: [400, 900, ""], bodyWeight: [300, 700, ""], baseFontSize: [14, 20, "px"], headingScale: [1, 1.5, ""],
  bodyLineHeight: [1.2, 2, ""], buttonRadius: [0, 32, "px"], buttonHoverBrightness: [.75, 1, ""], cardRadius: [0, 32, "px"],
  cardContentSpacing: [4, 32, "px"], badgeRadius: [0, 20, "px"], badgeFontWeight: [400, 900, ""], inputRadius: [0, 24, "px"],
  contentMaxWidth: [960, 1920, "px"], sectionSpacing: [16, 128, "px"], productGridGap: [4, 48, "px"], cardGap: [4, 48, "px"],
};

function appearanceCssValue(key: string, raw: unknown): string {
  const fallback = STOREFRONT_APPEARANCE_DEFAULTS[key as keyof StorefrontAppearance];
  if (COLOR_FIELDS.has(key)) return safeCssColor(raw) ?? String(fallback);
  if (key === "cardBorderVisible") return raw === false ? "none" : "solid";
  if (key === "fontFamily") return raw === "system" ? "system-ui" : "var(--font-geist-sans)";
  if (key === "buttonSize") return ({ compact: "0.375rem 0.625rem", comfortable: "0.5rem 0.875rem", large: "0.75rem 1.25rem" } as const)[raw as "compact" | "comfortable" | "large"] ?? "0.5rem 0.875rem";
  if (key === "cardShadow" || key === "shadowPreset") {
    const shadows: Record<string, string> = { none: "none", subtle: "0 2px 10px rgb(15 23 42 / .06)", medium: "0 6px 18px rgb(15 23 42 / .12)", strong: "0 12px 28px rgb(15 23 42 / .18)" };
    return shadows[String(raw)] ?? shadows[String(fallback)];
  }
  if (key === "surfacePreset") return typeof raw === "string" && ENUMS.surfacePreset.includes(raw) ? raw : String(fallback);
  if (key === "cardImageRatio") return ({ square: "1 / 1", portrait: "3 / 4", landscape: "4 / 3", natural: "auto" } as const)[raw as "square" | "portrait" | "landscape" | "natural"] ?? "1 / 1";
  if (key === "radiusPreset") return ({ sharp: "4px", comfortable: "10px", rounded: "16px" } as const)[raw as "sharp" | "comfortable" | "rounded"] ?? "10px";
  if (ENUMS[key]) return typeof raw === "string" && ENUMS[key].includes(raw) ? raw : String(fallback);
  if (RANGES[key]) {
    const [min, max, unit] = RANGES[key];
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : Number(fallback);
    return `${Math.min(max, Math.max(min, value))}${unit}`;
  }
  return String(fallback);
}

export function storefrontAppearanceStyle(raw: Record<string, unknown> | null | undefined): Record<string, string> {
  const properties = Object.fromEntries(Object.entries(STOREFRONT_CSS_PROPERTIES).map(([key, property]) => {
    const legacy = key === "backgroundPrimaryColor" ? raw?.backgroundColor
      : key === "textPrimaryColor" ? raw?.textColor
        : key === "tertiaryColor" ? raw?.accentColor
          : key === "errorColor" ? raw?.dangerColor : undefined;
    return [property, appearanceCssValue(key, raw?.[key] ?? legacy)];
  }));
  const numericValue = (key: string, min: number, max: number) => {
    const fallback = STOREFRONT_APPEARANCE_DEFAULTS[key as keyof StorefrontAppearance];
    const value = raw?.[key];
    return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : Number(fallback);
  };
  const base = numericValue("baseFontSize", 14, 20);
  const scale = numericValue("headingScale", 1, 1.5);
  return {
    ...properties,
    "--store-text-xs": `${base * .75}px`, "--store-text-sm": `${base * .875}px`,
    "--store-text-base": `${base}px`, "--store-text-lg": `${base * 1.125}px`,
    "--store-text-xl": `${base * 1.25}px`, "--store-text-2xl": `${base * 1.5}px`,
    "--store-text-3xl": `${base * 1.875}px`, "--store-heading-h1": `${base * scale * 2}px`,
    "--store-heading-h2": `${base * scale * 1.5}px`, "--store-heading-h3": `${base * scale * 1.25}px`,
  };
}

export function normalizeStorefrontAppearance(raw: unknown): Record<string, string | number | boolean> {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const legacy: Record<string, unknown> = {
    ...source,
    tertiaryColor: source.tertiaryColor ?? source.accentColor,
    backgroundPrimaryColor: source.backgroundPrimaryColor ?? source.backgroundColor,
    textPrimaryColor: source.textPrimaryColor ?? source.textColor,
    errorColor: source.errorColor ?? source.dangerColor,
  };
  return Object.fromEntries(Object.entries(STOREFRONT_APPEARANCE_DEFAULTS).map(([key, fallback]) => {
    const value = legacy[key] ?? fallback;
    if (COLOR_FIELDS.has(key)) return [key, typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback];
    if (key === "cardBorderVisible") return [key, typeof value === "boolean" ? value : fallback];
    if (ENUMS[key]) return [key, typeof value === "string" && ENUMS[key].includes(value) ? value : fallback];
    if (RANGES[key]) {
      const [min, max] = RANGES[key];
      return [key, typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : fallback];
    }
    return [key, fallback];
  }));
}
