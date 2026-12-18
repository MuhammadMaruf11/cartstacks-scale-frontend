/* eslint-disable @typescript-eslint/no-explicit-any */
// Server-only SEO data access (P8). Imported ONLY from Server Components /
// metadata functions / route handlers — never from a "use client" file.
import { cache } from "react";
import type { Metadata } from "next";
import { ApiError, api } from "@/lib/api";
import endpoints from "@/lib/endpoints";
import siteConfig from "@/config/site.config";
import { absoluteUrl } from "@/lib/siteUrl";
import { getProductBySlug } from "@/services/productService";
import { getPublicSetting } from "@/services/settingsPublicService";
import { absoluteImage, validCanonicalOverride } from "@/lib/seoPolicy";
import type { ReviewSummary } from "@/lib/structuredData";

const isNotFound = (err: unknown) => err instanceof ApiError && err.status === 404;

// React `cache()` = ONE upstream call per request even though both
// generateMetadata() and the page body ask for the same record (the product
// fetch is `no-store`, so without this it could be fetched twice per render).

/**
 * null  = the product does not exist / is unpublished / inactive (a real 404).
 * throws = the backend failed (500/timeout/network). Callers must NOT turn that
 *          into a 404: a transient outage would tell Googlebot the page is gone.
 */
export const getPublicProduct = cache(async (slug: string): Promise<any | null> => {
  try {
    const response = await getProductBySlug(slug);
    return response?.data ?? null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
});

/** Same 404-vs-outage contract as getPublicProduct, for categories. */
export const getPublicCategory = cache(async (slug: string): Promise<any | null> => {
  try {
    const res = await api<any>(endpoints.categories.detail(slug), { next: { revalidate: 60 } });
    return res.data ?? null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
});

/** Visible (moderated) review summary; best-effort — any failure just means "no rating markup". */
export const getReviewSummary = cache(async (productId: string): Promise<ReviewSummary | null> => {
  try {
    const res = await api<any>(endpoints.reviews.forProduct(productId), {
      next: { revalidate: 120 },
      params: { page: 1, limit: 1 },
    });
    const s = (res?.data ?? res)?.summary;
    const average = Number(s?.average);
    const count = Number(s?.count);
    return Number.isFinite(average) && Number.isFinite(count) && count > 0 ? { average, count } : null;
  } catch {
    return null;
  }
});

export interface SiteSeo {
  siteName: string;
  /** SEO Setup → Meta Title, else the site name (used for the homepage) */
  title: string;
  description?: string;
  /** the admin-approved default social image (SEO Setup → Meta Images), if any */
  defaultImage?: string;
  canonicalOverride?: string;
  logo?: string;
  phone?: string;
  email?: string;
  socialUrls: string[];
}

/** Brand name + default share image + business info, from the real admin settings. */
export const getSiteSeo = cache(async (): Promise<SiteSeo> => {
  const [seo, basic, social] = await Promise.all([
    getPublicSetting("seo_setup"),
    getPublicSetting("basic_information"),
    getPublicSetting("social_media_link"),
  ]);
  const images: unknown[] = Array.isArray(seo?.metaImages)
    ? seo.metaImages.flatMap((g: any) => g?.images ?? [])
    : seo?.metaImage
      ? [seo.metaImage]
      : [];
  return {
    siteName: (basic?.siteName || "CartStacks Scale").trim(),
    title: (seo?.metaTitle || basic?.siteName || "CartStacks Scale").trim(),
    description: (seo?.metaDescription || "").trim() || undefined,
    defaultImage: images.map((i) => absoluteImage(i as string)).find(Boolean),
    canonicalOverride: validCanonicalOverride(seo?.canonicalUrl, siteConfig.siteUrl),
    logo: absoluteImage(basic?.headerLogo) ?? absoluteImage(basic?.footerLogo),
    phone: basic?.phone || undefined,
    email: basic?.supportEmail || undefined,
    socialUrls: Object.values(social ?? {}).filter((v): v is string => typeof v === "string"),
  };
});

export interface PageMetaInput {
  title: string;
  description?: string;
  /** clean path (+ optional ?page=N) used for canonical & og:url; ignored when noindex */
  canonicalPath?: string;
  noindex?: boolean;
  /** page's own image; falls back to the admin-approved default share image */
  image?: string | null;
  keywords?: string[] | null;
  /** use `title` exactly as given (no "| Site" suffix) — the homepage */
  absoluteTitle?: boolean;
  /** an explicit absolute canonical chosen by an admin for THIS page */
  canonicalOverride?: string | null;
}

/**
 * One builder for every page so title, description, canonical, robots, Open
 * Graph and Twitter are always consistent. Next replaces (not merges) nested
 * `openGraph`/`twitter` objects from the parent layout, so siteName etc. must
 * be restated here.
 */
export async function buildPageMetadata(i: PageMetaInput): Promise<Metadata> {
  const site = await getSiteSeo();
  const canonical = i.noindex
    ? undefined
    : validCanonicalOverride(i.canonicalOverride, siteConfig.siteUrl) ?? (i.canonicalPath ? absoluteUrl(i.canonicalPath) : undefined);
  const image = absoluteImage(i.image) ?? site.defaultImage;
  const description = i.description?.trim() || site.description;
  const keywords = i.keywords?.filter(Boolean);
  // Avoid repeating the site name when the admin already put the brand in the title.
  const title =
    i.absoluteTitle || i.title.toLowerCase().includes(site.siteName.toLowerCase())
      ? { absolute: i.title }
      : i.title;

  return {
    title,
    ...(description ? { description } : {}),
    ...(keywords?.length ? { keywords } : {}),
    ...(canonical ? { alternates: { canonical } } : {}),
    ...(i.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      siteName: site.siteName,
      title: i.title,
      ...(description ? { description } : {}),
      ...(canonical ? { url: canonical } : {}),
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: i.title,
      ...(description ? { description } : {}),
      ...(image ? { images: [image] } : {}),
    },
  };
}
