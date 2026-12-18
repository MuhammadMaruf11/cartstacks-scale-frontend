import { getActiveFlashSaleProducts } from "@/services/flashSalePublicService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { ProductProps } from "@/types";
import ProductComp from "../categories/_components";
import FlashSaleTimer from "@/components/Home/FlashSaleBanner/FlashSaleTimer";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seoServer";
import { listingSeo } from "@/lib/seoPolicy";
import { getActiveFlashSale } from "@/services/flashSalePublicService";

export const revalidate = 30;

const PAGE_SIZE = 12;

// Flash sales are time-boxed: indexable only while one is actually running.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const sale = await getActiveFlashSale();
  const seo = listingSeo({ path: "/flash-sale", query: await searchParams });
  return buildPageMetadata({
    title: `${sale?.title || "Flash Sale"}${seo.titleSuffix}`,
    canonicalPath: seo.canonicalPath,
    noindex: seo.noindex || !sale,
  });
}

export default async function FlashSalePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;

  const page = Math.max(1, Number(pageParam) || 1);

  const result = await getActiveFlashSaleProducts({
    page,
    limit: PAGE_SIZE,
  });

  const products: ProductProps[] = (result.data ?? []).map(
    mapProductToCardProps,
  );

  return (
    <div className="pt-32 pb-16">
      <div className="container mx-auto px-4 mb-6">
        {result.sale ? (
          <FlashSaleTimer
            title={result.sale.title}
            discountType={result.sale.discountType}
            discountValue={result.sale.discountValue}
            endsAt={result.sale.endsAt}
          />
        ) : (
          <>
            <h1 className="text-2xl font-bold text-secondary sm:text-3xl">Flash Sale</h1>
            <p className="mt-2 text-slate-500">
              There&apos;s no active flash sale right now. Check back soon!
            </p>
          </>
        )}
      </div>

      {result.sale && (
        <ProductComp
          products={products}
          meta={result.meta}
          basePath="/flash-sale"
        />
      )}
    </div>
  );
}
