import Image from "next/image";
import { getActiveCampaignProducts } from "@/services/campaignPublicService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { ProductProps } from "@/types";
import ProductComp from "../categories/_components";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seoServer";
import { listingSeo } from "@/lib/seoPolicy";
import { getActiveCampaign } from "@/services/campaignPublicService";

export const revalidate = 30;

const PAGE_SIZE = 12;

// The campaign page only has real content while a campaign is active; otherwise
// it renders "no active campaign" and is not indexed.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const campaign = await getActiveCampaign();
  const seo = listingSeo({ path: "/campaign", query: await searchParams });
  return buildPageMetadata({
    title: `${campaign?.name || "Campaign"}${seo.titleSuffix}`,
    canonicalPath: seo.canonicalPath,
    noindex: seo.noindex || !campaign,
    image: campaign?.banner,
  });
}

export default async function CampaignPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const result = await getActiveCampaignProducts({ page, limit: PAGE_SIZE });
  const products: ProductProps[] = (result.data ?? []).map(
    mapProductToCardProps,
  );

  return (
    <div className="pt-32 pb-16">
      {result.campaign ? (
        <>
          <div className="container mx-auto mb-6 px-4">
            <h1 className="text-2xl font-bold text-secondary sm:text-3xl">
              {result.campaign.name}
            </h1>
          </div>
          {result.campaign.banner && (
            <div className="container mx-auto px-4 mb-8">
              <div className="relative w-full rounded-xl overflow-hidden">
                <Image
                  src={result.campaign.banner}
                  alt={result.campaign.name}
                  height={480}
                  width={1688}
                  className="max-h-120 object-cover"
                  priority
                />
              </div>
            </div>
          )}
          <ProductComp
            products={products}
            meta={result.meta}
            basePath="/campaign"
          />
        </>
      ) : (
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-bold mb-2 text-secondary">Campaign</h1>
          <p className="text-slate-500">
            There&apos;s no active campaign right now. Check back soon!
          </p>
        </div>
      )}
    </div>
  );
}
