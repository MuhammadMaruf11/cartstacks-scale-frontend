/* eslint-disable @typescript-eslint/no-explicit-any */
import TrackedBannerLink from "@/components/common/TrackedBannerLink";
import Image from "next/image";
import { getActiveCampaignProducts } from "@/services/campaignPublicService";
import { mapProductToCardProps } from "@/services/productTransformer";
import HomeIcon from "../HomeIcon";
import HomeSectionHeader from "../HomeSectionHeader";
import LiveProductTile from "../LiveProductTile";
import ProductRail from "../ProductRail";

export const revalidate = 30;

// "Mega Campaign": the active campaign's real banner (links to /campaign as
// before) and, below it, that campaign's real products.
export default async function CampaignBanner({
  title,
  subtitle = "Grand savings festival • Limited time deals",
  limit = 12,
}: {
  title?: string;
  subtitle?: string;
  limit?: number;
} = {}) {
  const result = await getActiveCampaignProducts({
    page: 1,
    limit,
  });

  const campaign = result.campaign;
  const products = (Array.isArray(result.data) ? result.data : []).map(
    (p: any) => mapProductToCardProps(p),
  );

  if (!campaign?.banner && products.length === 0) {
    return null;
  }

  return (
    <section
      id="mega-campaign-section"
      className="mx-auto flex w-full max-w-430 flex-col gap-3 overflow-hidden"
    >
      <HomeSectionHeader
        icon="campaign"
        tileClassName="bg-badge-flash/10 text-badge-flash"
        title={title || campaign?.name || "Mega Campaign"}
        subtitle={subtitle}
        href="/campaign"
        linkLabel="View All"
      />

      {campaign?.banner && (
        <div className="px-4">
          <TrackedBannerLink
            href="/campaign"
            bannerId={campaign?.id}
            placement="campaign"
            className="hp-lift group relative block w-full max-h-120 overflow-hidden rounded-2xl bg-secondary shadow-xs"
            aria-label={`View ${campaign.name} campaign`}
          >
            <Image
              src={campaign.banner}
              alt={campaign.name}
              height={480}
              width={1688}
              className="object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            <div className="absolute inset-x-4 bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 text-white sm:inset-x-8 sm:bottom-5">
              <div className="min-w-0 text-[16px] font-extrabold leading-tight sm:text-[20px]">
                {campaign.name}
              </div>
              <span className="hp-press flex h-9 items-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-bold text-white shadow-md">
                <HomeIcon name="shopping_bag" className="text-[18px]" />
                Explore Deals
              </span>
            </div>
          </TrackedBannerLink>
        </div>
      )}

      <ProductRail
        fade
        itemWidth={252}
        items={products.map((product: any, i: number) => (
          <LiveProductTile
            key={product.id ?? product.slug ?? i}
            product={product}
            variant="wide"
            showCategory
          />
        ))}
      />
    </section>
  );
}
