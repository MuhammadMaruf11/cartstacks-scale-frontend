/* eslint-disable @typescript-eslint/no-explicit-any */
import { safeCssColor } from "@/lib/safeCssColor";
import type { Metadata } from "next";
import { Geist, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import "./custom.css";
import { Toaster } from "react-hot-toast";
import ReactQueryProvider from "@/providers/ReactQueryProvider";
import siteConfig from "@/config/site.config";
import { getPublicSetting } from "@/services/settingsPublicService";
import TrackingScripts from "@/components/common/TrackingScripts";

// English Font (Geist)
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});


// Bengali font (12C-A-F2): the storefront / admin / invoice preview + print render Bengali with it, so Bangla names and addresses
// look the same on every device instead of depending on what the viewer's OS happens to have. Latin text keeps Geist.
const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali"],
  display: "swap",
});

// Dynamic — pulls from the real SEO Setup admin page instead of a hardcoded
// object, so changing it there actually changes the site's metadata.
export async function generateMetadata(): Promise<Metadata> {
  const [seo, basicInfo] = await Promise.all([
    getPublicSetting("seo_setup"),
    getPublicSetting("basic_information"),
  ]);

  const siteName = basicInfo?.siteName || "CartStacks Scale";

  const ogImages: string[] = Array.isArray(seo?.metaImages)
    ? seo.metaImages.flatMap((group: any) => group?.images ?? [])
    : seo?.metaImage
      ? [seo.metaImage]
      : [];

  const title = seo?.metaTitle || siteName;
  const description = seo?.metaDescription || "CartStacks Scale is a single-vendor e-commerce business platform.";

  return {
    // Resolves any relative canonical / Open Graph URL against the STOREFRONT
    // origin (NEXT_PUBLIC_SITE_URL), never the API origin.
    metadataBase: siteConfig.siteUrl ? new URL(siteConfig.siteUrl) : undefined,
    // P8: a title TEMPLATE, so every page that sets only its own title is
    // "<page> | <site>" instead of all of them sharing one identical title.
    title: { default: title, template: `%s | ${siteName}` },
    description,
    keywords: seo?.metaKeywords || undefined,
    authors: seo?.authorName ? [{ name: seo.authorName }] : undefined,
    // P8: NO site-wide canonical here. A layout-level canonical is inherited by
    // every route that doesn't define its own — /about, /contact … would all
    // have nominated the same URL as THEIR canonical. The admin's SEO Setup
    // "Canonical URL" is now applied to the homepage only (see (pages)/page.tsx);
    // every other page sets its own.
    icons: basicInfo?.favicon ? { icon: basicInfo.favicon } : undefined,
    openGraph: {
      type: "website",
      siteName,
      title,
      description,
      images: ogImages.length > 0 ? ogImages : undefined,
    },
    twitter: {
      card: ogImages.length > 0 ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImages.length > 0 ? ogImages : undefined,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = await getPublicSetting("theme_colors");

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${notoBengali.variable} h-full antialiased`}
    >
      <head>
        {theme && (
          <style
            // Overrides the @theme CSS variables in globals.css with the
            // admin-configured palette — no component changes needed since
            // they already reference these variables via Tailwind classes.
            dangerouslySetInnerHTML={{
              __html: `:root { ${[
                // P6: values are validated (safeCssColor) before being
                // interpolated into raw CSS — see lib/safeCssColor.ts.
                safeCssColor(theme.primaryColor) &&
                  `--color-primary: ${safeCssColor(theme.primaryColor)};`,
                safeCssColor(theme.secondaryColor) &&
                  `--color-secondary: ${safeCssColor(theme.secondaryColor)};`,
                safeCssColor(theme.backgroundColor) &&
                  `--color-background: ${safeCssColor(theme.backgroundColor)};`,
                safeCssColor(theme.textColor) &&
                  `--color-foreground: ${safeCssColor(theme.textColor)};`,
              ]
                .filter(Boolean)
                .join(" ")} }`,
            }}
          />
        )}
      </head>
      <body
        className="min-h-full flex flex-col"
        suppressHydrationWarning={true}
      >
        <TrackingScripts />
        <ReactQueryProvider>
          <Toaster
            position="top-right"
            gutter={8}
            toastOptions={{ duration: 4000, error: { duration: 5000 }, style: { maxWidth: 420 } }}
          />
          <main className="flex-1">{children}</main>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
