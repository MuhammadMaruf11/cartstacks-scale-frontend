import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seoServer";
import { absoluteImage } from "@/lib/seoPolicy";

// Metadata builder for the Brand / Shop storefront pages. Since P8 it delegates
// to the shared buildPageMetadata() so these pages behave exactly like every other
// page (site name in Open Graph, the admin-approved fallback share image,
// consistent noindex handling) and adds page-aware canonicals:
//   ?page=1 → the clean URL (or the admin's canonical override)
//   ?page=N → self-canonical `?page=N` with a unique "– Page N" title
//   noindex (search / filters) → no canonical at all
export async function buildEntityMetadata(opts: {
  title: string;
  description: string;
  /** site path, e.g. `/brands/nike` — never includes query params */
  path: string;
  keywords?: string[] | null;
  /** first usable ABSOLUTE image wins (SEO image → logo → banner/cover …) */
  images?: (string | null | undefined)[];
  /** admin-set canonical override; honoured on page 1 only */
  canonicalUrl?: string | null;
  /** search / filtered variants should not compete with the canonical page */
  noindex?: boolean;
  page?: number;
}): Promise<Metadata> {
  const page = opts.page && opts.page > 1 ? opts.page : 1;
  return buildPageMetadata({
    title: `${opts.title}${page > 1 ? ` – Page ${page}` : ""}`,
    description: opts.description,
    canonicalPath: page > 1 ? `${opts.path}?page=${page}` : opts.path,
    canonicalOverride: page > 1 ? undefined : opts.canonicalUrl,
    noindex: opts.noindex,
    image: (opts.images ?? []).map((i) => absoluteImage(i)).find(Boolean),
    keywords: opts.keywords?.filter(Boolean),
  });
}
