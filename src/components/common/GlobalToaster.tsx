"use client";

import { usePathname } from "next/navigation";
import { Toaster } from "react-hot-toast";
import type { DefaultToastOptions } from "react-hot-toast";
import { useQuery } from "@tanstack/react-query";
import { normalizeStorefrontAppearance } from "@/config/storefrontAppearance";
import { settingsService } from "@/services/settingsService";

const radiusByPreset = { sharp: 4, comfortable: 10, rounded: 16 } as const;
const shadowByPreset = {
  none: "none",
  subtle: "0 2px 10px rgb(15 23 42 / .06)",
  medium: "0 6px 18px rgb(15 23 42 / .12)",
  strong: "0 12px 28px rgb(15 23 42 / .18)",
} as const;

export default function GlobalToaster({ appearance }: { appearance: Record<string, unknown> | null }) {
  const pathname = usePathname();
  const isAdminSurface = pathname === "/login" || pathname?.startsWith("/admin");
  const { data: publicThemeSetting } = useQuery({
    queryKey: ["public-settings", "theme_colors"],
    queryFn: () => settingsService.getPublicByKey("theme_colors"),
    enabled: !isAdminSurface,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const savedAppearance = publicThemeSetting?.data?.value
    ?? publicThemeSetting?.value
    ?? appearance;

  // Keep the existing global queue and its options on admin routes. Public
  // routes use the saved storefront appearance without changing toast callers.
  const toastOptions: DefaultToastOptions = isAdminSurface
    ? { duration: 4000, error: { duration: 5000 }, style: { maxWidth: 420 } }
    : (() => {
        const values = normalizeStorefrontAppearance(savedAppearance);
        const style = {
          maxWidth: 420,
          backgroundColor: values.backgroundSecondaryColor as string,
          color: values.textPrimaryColor as string,
          border: `1px solid ${values.borderColor}`,
          borderRadius: `${radiusByPreset[values.radiusPreset as keyof typeof radiusByPreset]}px`,
          boxShadow: shadowByPreset[values.shadowPreset as keyof typeof shadowByPreset],
          fontFamily: values.fontFamily === "system"
            ? "system-ui, var(--font-bengali), sans-serif"
            : "var(--font-geist-sans), var(--font-bengali), sans-serif",
          fontSize: `${values.baseFontSize}px`,
          fontWeight: Number(values.bodyWeight),
        };
        return {
          duration: 4000,
          error: {
            duration: 5000,
            style: { ...style, borderColor: String(values.errorColor) },
            iconTheme: { primary: values.errorColor as string, secondary: values.backgroundSecondaryColor as string },
          },
          success: {
            style: { ...style, borderColor: String(values.successColor) },
            iconTheme: { primary: values.successColor as string, secondary: values.backgroundSecondaryColor as string },
          },
          loading: {
            style: { ...style, borderColor: String(values.infoColor) },
            iconTheme: { primary: values.infoColor as string, secondary: values.backgroundSecondaryColor as string },
          },
          // react-hot-toast has no warning/info types; untyped notices use the
          // informational role while retaining their per-toast options.
          style: { ...style, borderColor: String(values.infoColor) },
          iconTheme: { primary: values.infoColor as string, secondary: values.backgroundSecondaryColor as string },
        };
      })();

  return <Toaster position="top-right" gutter={8} toastOptions={toastOptions} />;
}
