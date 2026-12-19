"use client";
import { ConfigProvider } from "antd";
import { normalizeStorefrontAppearance, STOREFRONT_APPEARANCE_DEFAULTS } from "@/config/storefrontAppearance";

// Existing provider for all public storefront chrome and content. Admin stays
// outside this provider, while portal-based Ant Design controls inherit saved
// theme tokens through React context.
export default function StorefrontTheme({ children, appearance }: { children: React.ReactNode; appearance?: Record<string, unknown> | null }) {
  const normalized = normalizeStorefrontAppearance(appearance);
  const bounded = (key: string, min: number, max: number, fallback: number) => {
    const value = normalized[key];
    return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  const colors = Object.fromEntries(
    ["primaryColor", "secondaryColor", "tertiaryColor", "backgroundPrimaryColor", "backgroundSecondaryColor", "textPrimaryColor", "textSecondaryColor", "textMutedColor", "borderColor", "successColor", "warningColor", "errorColor", "infoColor"].map((key) => {
      return [key, normalized[key] ?? STOREFRONT_APPEARANCE_DEFAULTS[key as keyof typeof STOREFRONT_APPEARANCE_DEFAULTS]];
    }),
  ) as Record<string, string>;
  const fontFamily = normalized.fontFamily === "system" ? "system-ui, var(--font-bengali), sans-serif" : "var(--font-geist-sans), var(--font-bengali), sans-serif";
  const radius = bounded("buttonRadius", 0, 32, STOREFRONT_APPEARANCE_DEFAULTS.buttonRadius);
  const size = normalized.buttonSize === "compact" ? 36 : normalized.buttonSize === "large" ? 48 : 40;
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: colors.primaryColor,
          colorLink: colors.primaryColor,
          colorLinkHover: colors.tertiaryColor,
          colorBorder: colors.borderColor,
          colorTextBase: colors.textPrimaryColor,
          colorTextSecondary: colors.textSecondaryColor,
          colorSuccess: colors.successColor,
          colorWarning: colors.warningColor,
          colorError: colors.errorColor,
          colorInfo: colors.infoColor,
          colorBgBase: colors.backgroundPrimaryColor,
          colorBgContainer: normalized.cardBackground as string,
          colorBgElevated: colors.backgroundSecondaryColor,
          fontWeightStrong: bounded("headingWeight", 400, 900, STOREFRONT_APPEARANCE_DEFAULTS.headingWeight),
          fontFamily,
          fontSize: bounded("baseFontSize", 14, 20, STOREFRONT_APPEARANCE_DEFAULTS.baseFontSize),
          lineHeight: bounded("bodyLineHeight", 1.2, 2, STOREFRONT_APPEARANCE_DEFAULTS.bodyLineHeight),
          borderRadius: radius,
          controlHeight: size,
        },
        components: {
          Card: {
            borderRadiusLG: bounded("cardRadius", 0, 32, STOREFRONT_APPEARANCE_DEFAULTS.cardRadius),
          },
          Modal: {
            borderRadiusLG: bounded("cardRadius", 0, 32, STOREFRONT_APPEARANCE_DEFAULTS.cardRadius),
          },
          Table: {
            headerBg: colors.backgroundSecondaryColor,
            headerColor: colors.textSecondaryColor,
            rowHoverBg: colors.backgroundSecondaryColor,
            borderColor: colors.borderColor,
          },
          Tabs: {
            itemSelectedColor: colors.primaryColor,
            inkBarColor: colors.primaryColor,
          },
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
