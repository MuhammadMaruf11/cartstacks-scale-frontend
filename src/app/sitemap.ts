import type { MetadataRoute } from "next";
import siteConfig from "@/config/site.config";
import { getProductsWithMeta } from "@/services/productService";
import { getCategoryTreeStrict } from "@/services/categoryPublicService";
import { getAllPublicSlugs } from "@/services/shopPublicService";
import { getActiveCampaign } from "@/services/campaignPublicService";
import { getActiveFlashSale } from "@/services/flashSalePublicService";
import { hasAboutContent, hasFaqs, POLICY_PAGES, policyTypesWithContent } from "@/lib/contentSeo";
import { buildSitemapReport, PRODUCT_PAGE_SIZE } from "@/lib/sitemapBuilder";

// Rebuilt at most once an hour: the catalogue is walked in pages of 100, so it
// must not run on every crawler hit. Newly published items appear within the hour.
export const revalidate = 3600;

// URLs are built on the PUBLIC STOREFRONT origin (NEXT_PUBLIC_SITE_URL). All data
// comes through the same public services the storefront pages use, so only
// published / active records can ever appear. See lib/sitemapBuilder.ts for the
// inclusion/exclusion rules.
//
// FAILURES ARE NEVER SILENT (P9). The category and shop/brand sources used to
// swallow API errors and the sitemap quietly lost those URLs. They now use strict
// fetchers, and every failed source is logged with a greppable, ERROR-level line:
//     [sitemap] INCOMPLETE — N source failure(s): categories, … | categories: <reason>
// The output is otherwise UNCHANGED: a failed source is omitted and the rest is
// still published, as before (a transient error must not take the whole sitemap
// down). That partial file is then cached by ISR for up to an hour.
//
// Opt-in fail-closed: set SITEMAP_FAIL_ON_INCOMPLETE=true and, when a CATALOGUE
// source (products / categories / shops / brands) fails at RUNTIME, the route
// throws instead of publishing the gap — the intent being that Next keeps the last
// successfully generated sitemap and a first-ever generation answers 5xx, which
// crawlers retry. (That ISR fallback is Next behaviour I could not verify offline;
// see the P9 report.) It never throws during `next build`: the API is typically
// unreachable while an image builds (see Dockerfile), and a throw would fail the
// build — a build-time sitemap may be partial until the first regeneration.
//
// Content flags (about/FAQ/policies/campaign/flash sale) come from services that
// degrade to "absent" by design; an outage omits those pages (conservative) and
// is not reported here.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const report = await buildSitemapReport({
    siteUrl: siteConfig.siteUrl,
    fetchProductPage: (page) => getProductsWithMeta({ page, limit: PRODUCT_PAGE_SIZE }),
    getCategoryTree: getCategoryTreeStrict,
    getShopSlugs: () => getAllPublicSlugs("shops", { strict: true }),
    getBrandSlugs: () => getAllPublicSlugs("brands", { strict: true }),
    getPolicyPaths: async () => (await policyTypesWithContent()).map((t) => POLICY_PAGES[t].path),
    hasAbout: hasAboutContent,
    hasFaqs,
    hasActiveCampaign: async () => !!(await getActiveCampaign()),
    hasActiveFlashSale: async () => !!(await getActiveFlashSale()),
    warn: (m, err) => console.error(m, err ?? ""),
  });

  if (report.failures.length > 0) {
    const sources = [...new Set(report.failures.map((f) => f.source))].join(", ");
    console.error(
      `[sitemap] INCOMPLETE — ${report.failures.length} source failure(s): ${sources}. ` +
        report.failures.map((f) => `${f.source}: ${f.message}`).join(" | "),
    );
    const critical = report.failures.some((f) => f.critical);
    if (
      critical &&
      process.env.SITEMAP_FAIL_ON_INCOMPLETE === "true" &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      throw new Error(`Sitemap not published: catalogue source(s) failed (${sources}).`);
    }
  }
  return report.entries;
}
