/* eslint-disable @typescript-eslint/no-explicit-any */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicProduct } from "@/lib/seoServer";
import { productMetadata, productStructuredData } from "@/lib/catalogSeo";
import JsonLd from "@/components/seo/JsonLd";
import ProductDetails from "./_components";
import { faqJsonLd, getPublicQA } from "@/services/questionsPublicService";
import { getPolicyByType } from "@/services/policiesPublicService";
import { pickShippingReturns } from "@/lib/productPolicies";
import { validCanonicalOverride } from "@/lib/seoPolicy";
import { absoluteUrl } from "@/lib/siteUrl";
import siteConfig from "@/config/site.config";

// PRODUCT SEO (see lib/catalogSeo.ts). Metadata + JSON-LD come from the SAME public
// product record the page body renders (getPublicProduct is request-deduplicated),
// and that record is already a 404 for Draft/inactive products
// (ProductsService.findOnePublic), so nothing is generated for a product a visitor
// can't see.
//
// P8: a backend FAILURE (500/timeout) used to be swallowed into `null` and rendered
// as a 404 — telling crawlers a live product was gone. Now only a real 404 is "not
// found"; any other failure surfaces as an error (HTTP 5xx), which crawlers treat
// as temporary.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  return productMetadata((await params).slug);
}

export default async function SingleProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const slug = (await params).slug;

  // Throws on a backend failure; null only for a genuine 404.
  const product: any = await getPublicProduct(slug);
  if (!product) notFound();

  const [ld, qa, policies] = await Promise.all([
    productStructuredData(product),
    getPublicQA({ productId: product.id }),
    getPolicyByType(), // existing admin-managed policies (cached); only the shipping/returns text is passed on
  ]);
  const shippingReturns = pickShippingReturns(policies);
  // The address Copy link / Share hand out: exactly the canonical the page declares in <link rel="canonical">
  // (admin override, else the clean /products/<slug> URL). undefined when NEXT_PUBLIC_SITE_URL is not set;
  // the browser then falls back to its own origin + the same clean path.
  const shareUrl =
    validCanonicalOverride(product.canonicalUrl, siteConfig.siteUrl) ?? absoluteUrl(`/products/${product.slug}`);

  return (
    <div className="pt-32 pb-8">
      <JsonLd data={ld.product} />
      <JsonLd data={ld.breadcrumb} />
      <JsonLd data={faqJsonLd(qa)} />
      <ProductDetails product={product} shippingReturns={shippingReturns} shareUrl={shareUrl} />
    </div>
  );
}
