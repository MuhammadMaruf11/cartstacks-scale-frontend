import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/siteUrl";
import { ROBOTS_DISALLOWED_PATHS } from "@/lib/seoPolicy";

// Crawl-wasteful or private areas are disallowed (list shared with next.config's
// X-Robots-Tag rules via lib/seoPolicy). Deliberately NOT disallowed:
//  * query-string URLs such as ?search= / ?sortBy= — they are handled with
//    `noindex` / canonicals in page metadata, which crawlers can only see if they
//    may fetch the page (blocking them would hide the directive and leave bare
//    URLs in the index);
//  * /_next/ assets, images and CSS — needed to render public pages;
//  * wishlist, track-order, docs, homepage-preview — crawlable but noindex.
// robots.txt is not access control: private routes are protected by auth.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...ROBOTS_DISALLOWED_PATHS],
    },
    // storefront origin (not the API origin); omitted when NEXT_PUBLIC_SITE_URL is unset
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
