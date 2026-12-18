import siteConfig from "@/config/site.config";

/**
 * Absolute URL on the public STOREFRONT for a site path (e.g. "/products/x"),
 * or undefined when NEXT_PUBLIC_SITE_URL isn't configured — callers then omit
 * canonical / og:url instead of emitting a wrong (API-origin) address.
 */
export function absoluteUrl(path: string): string | undefined {
  if (!siteConfig.siteUrl) return undefined;
  return `${siteConfig.siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}
