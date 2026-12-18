import type { Metadata } from "next";
import HomeLayoutRenderer from "@/components/Home/layout/HomeLayoutRenderer";
import JsonLd from "@/components/seo/JsonLd";
import { getPublishedLayout } from "@/services/homeLayoutService";
import { buildPageMetadata, getSiteSeo } from "@/lib/seoServer";
import { absoluteUrl } from "@/lib/siteUrl";
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from "@/lib/structuredData";

// Homepage SEO (P8). Title/description/image come from the admin's SEO Setup;
// the canonical is the admin's configured Canonical URL when it is a valid
// absolute URL, otherwise the storefront root.
export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSeo();
  return buildPageMetadata({
    title: site.title,
    absoluteTitle: true,
    canonicalPath: "/",
    canonicalOverride: site.canonicalOverride,
  });
}

// The public Homepage renders the PUBLISHED layout (admin → Homepage Builder),
// in its saved order, through the same renderer the builder's preview uses.
// With nothing published it renders the default layout — today's Homepage.
export default async function Home() {
  const [layout, site] = await Promise.all([getPublishedLayout(), getSiteSeo()]);
  const url = absoluteUrl("/");
  return (
    <>
      {/* Organization/WebSite only on the homepage, from the store's own configured info. */}
      <JsonLd
        data={buildOrganizationJsonLd({
          name: site.siteName,
          url,
          logo: site.logo,
          phone: site.phone,
          email: site.email,
          socialUrls: site.socialUrls,
        })}
      />
      <JsonLd data={buildWebSiteJsonLd(site.siteName, url)} />
      <HomeLayoutRenderer
        layout={layout}
        mode="live"
        presentation="storefront"
      />
    </>
  );
}
