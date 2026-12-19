/* eslint-disable react-hooks/purity */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fragment, type ReactNode } from "react";
import Accessories from "../Accessories";
import BestSelling from "../BestSelling";
import CampaignBanner from "../CampaignBanner";
import CategorySection from "../CategorySection";
import FlashSaleBanner from "../FlashSaleBanner";
import HeroSlider from "../HeorSlider";
import HomeCatalogGateway from "../HomeCatalogGateway";
import HomeCategoryProducts, {
  type CategoryTab,
} from "../HomeCategoryProducts";
import HomeClearance from "../HomeClearance";
import HomeCollection from "../HomeCollection";
import HomeCommunity, { type CommunityCard } from "../HomeCommunity";
import HomeOffers from "../HomeOffers";
import HomeNewsletter from "../HomeNewsletter";
import HomeProductSection from "../HomeProductSection";
import HomeReviews from "../HomeReviews";
import HomeShopShowcase from "../HomeShopShowcase";
import HomeTopRated from "../HomeTopRated";
import HomeTrustStrip from "../HomeTrustStrip";
import BuilderFrame from "./BuilderFrame";

import {
  filterProducts,
  limitList,
  sortProducts,
  uniqueById,
} from "./productSource";

import { isScheduledNow, safeHref } from "./schedule";
import { loadHomeData, type HomeData } from "./loadHomeData";
import type { HomeLayout, HomeSectionInstance } from "./types";
import type { ProductProps } from "@/types";

const num = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
};

const str = (v: unknown, fallback?: string): string | undefined =>
  typeof v === "string" && v.trim() ? v : fallback;

// Hero: hand-picked banners (in the picked order) when any are chosen,
// else every active banner.
function pickBanners(active: any[], picked: unknown): any[] {
  if (!Array.isArray(picked) || picked.length === 0) return active;

  const byId = new Map(active.map((b: any) => [b.id, b]));

  return picked.map((x: any) => byId.get(x?.id)).filter((b): b is any => !!b);
}

/**
 * Resolve product references into complete ProductProps objects, looking in
 * EVERY loaded source (main pool, hand-picked extras, per-section server lists),
 * never only the latest-100 pool. Products that no longer exist are excluded.
 */
function resolveProducts(
  items: readonly { id?: string | undefined }[],
  data: HomeData,
): ProductProps[] {
  const byId = new Map<string, ProductProps>();
  const add = (p: ProductProps) => {
    if (typeof p.id === "string" && p.id.trim() && !byId.has(p.id)) byId.set(p.id, p);
  };
  data.products.forEach(add);
  data.extraProducts.forEach(add);
  data.sectionProducts.forEach((l) => l.forEach(add));
  data.flashProducts.forEach(add);

  return items
    .filter((item): item is { id: string } => typeof item.id === "string" && item.id.trim().length > 0)
    .map((item) => byId.get(item.id) ?? (typeof (item as any).name === "string" ? (item as unknown as ProductProps) : undefined))
    .filter((product): product is ProductProps => Boolean(product));
}

// Hand-picked products in the admin's order.
// Inactive or deleted products are excluded.
function pickedProducts(
  c: Record<string, any>,
  data: HomeData,
): ProductProps[] {
  const list = filterProducts(data, "selected", {
    picked: Array.isArray(c.products) ? c.products : [],
  });

  return list.filter((p: any) => p?.isActive !== false);
}

function bannerOf(c: Record<string, any>, alt: string) {
  const image = str(c.bannerImage);

  if (!image) return undefined;

  const href = safeHref(c.bannerLink);

  return {
    image,
    href,
    label: href ? str(c.buttonLabel) : undefined,
    alt,
  };
}

// ONE place that turns a saved section instance into the real Homepage.
// The public "/" and the admin preview both render through here,
// so they cannot drift apart.
function renderSection(s: HomeSectionInstance, data: HomeData): ReactNode {
  const c = s.settings;

  switch (s.type) {
    case "hero":
      return (
        <HeroSlider
          banners={limitList(
            pickBanners(data.banners, c.banners),
            num(c.maxBanners),
          ).map((b: any) => ({
            id: b.id,
            image: b.image,
            link: b.link,
          }))}
        />
      );

    case "categories":
      return (
        <CategorySection
          title={str(c.title)}
          parentCategoryId={str(c.parentCategoryId) ?? null}
          limit={num(c.limit)}
        />
      );

    case "flash-sale":
      return (
        <FlashSaleBanner
          products={limitList(data.flashProducts, num(c.limit) ?? 6)}
          sale={data.flashSale}
          title={str(c.title)}
        />
      );

    case "campaign":
      return (
        <CampaignBanner
          title={str(c.title)}
          subtitle={str(c.subtitle)}
          limit={num(c.limit) ?? 12}
        />
      );

    case "best-selling":
    case "accessories": {
      // Optional hand-picked override; otherwise use automatic source.
      const picks = Array.isArray(c.products) ? c.products : [];

      const rawBase = picks.length
        ? filterProducts(data, "selected", { picked: picks })
        : data.sectionProducts.has(s.id)
          ? data.sectionProducts.get(s.id)!
          : filterProducts(data, s.type);

      // Resolve every item to a complete ProductProps object.
      const base = resolveProducts(
        rawBase.filter((item: any) => item?.isActive !== false),
        data,
      );

      const list = limitList(
        sortProducts(uniqueById(base), c.sort),
        num(c.limit),
      );

      if (list.length === 0) return null;

      const Comp = s.type === "best-selling" ? BestSelling : Accessories;

      return (
        <Comp data={list} title={str(c.title)} subtitle={str(c.subtitle)} />
      );
    }

    case "product-section": {
      const source = str(c.source, "new-collection")!;

      const serverList =
        source !== "selected" ? data.sectionProducts.get(s.id) : undefined;

      const rawList =
        serverList ??
        filterProducts(data, source, {
          categoryId: str(c.categoryId),
          picked: Array.isArray(c.products) ? c.products : [],
        });

      // Resolve items to complete ProductProps objects.
      const base = resolveProducts(
        rawList.filter((item: any) => item?.isActive !== false),
        data,
      );

      const list = limitList(
        sortProducts(
          uniqueById(base),
          // Hand-picked products keep admin order unless a sort is chosen.
          c.sort,
        ),
        num(c.limit),
      );

      return (
        <HomeProductSection
          title={str(c.title, "Products")!}
          filterType={source}
          products={list}
        />
      );
    }

    case "top-rated": {
      // Optional hand-picked list: only those products, in the admin's order, when they have reviews.
      const picks: { id: string }[] = Array.isArray(c.products) ? c.products : [];
      const ratedById = new Map(data.reviewData.rated.map((r) => [r.product.id, r]));
      const rated = picks.length
        ? picks.map((p) => ratedById.get(p.id)).filter((r): r is NonNullable<typeof r> => !!r)
        : data.ranked;
      return (
        <HomeTopRated
          rated={rated}
          title={str(c.title)}
          subtitle={str(c.subtitle)}
          limit={num(c.limit)}
        />
      );
    }

    case "category-tabs": {
      const tabs: CategoryTab[] = data.categoryTree
        .map((cat: any) => ({
          key: cat.id as string,
          label: cat.name as string,
          products: limitList(
            data.tabProducts.get(s.id)?.get(cat.id) ??
              filterProducts(data, "category", {
                categoryId: cat.id,
              }),
            num(c.limit),
          ),
        }))
        .filter((t: CategoryTab) => t.products.length > 0)
        .slice(0, num(c.maxTabs) ?? 8);

      return (
        <HomeCategoryProducts
          tabs={tabs}
          title={str(c.title)}
          subtitle={str(c.subtitle)}
        />
      );
    }

    case "trust-strip": {
      const items = (Array.isArray(c.items) ? c.items : []).filter(
        (i: any) => i && typeof i.title === "string" && i.title.trim(),
      );

      if (items.length === 0) return null;

      return <HomeTrustStrip items={items} hoverLift />;
    }

    case "shop-showcase": {
      const picked: { id: string }[] = Array.isArray(c.shops) ? c.shops : [];

      const shops = picked.length
        ? picked
            .map((p) => data.shops.find((sh) => sh.id === p.id))
            .filter((sh): sh is NonNullable<typeof sh> => !!sh)
        : limitList(data.shops, num(c.limit) ?? 7);

      return (
        <HomeShopShowcase
          shops={shops}
          products={data.products}
          title={str(c.title)}
          subtitle={str(c.subtitle)}
        />
      );
    }

    case "clearance":
      return (
        <HomeClearance
          products={
            c.source === "selected"
              ? pickedProducts(c, data)
              : uniqueById([...(data.sectionProducts.get(s.id) ?? []), ...data.products])
          }
          keepOrder={c.source === "selected"}
          title={str(c.title)}
          subtitle={str(c.subtitle)}
          limit={num(c.limit)}
          banner={bannerOf(c, str(c.title, "Clearance Sale")!)}
        />
      );

    case "offers-coupons":
      return (
        <HomeOffers
          coupons={limitList(
            data.sectionCoupons.get(s.id) ?? [],
            num(c.limit) ?? 6,
          )}
          title={str(c.title)}
          subtitle={str(c.subtitle)}
        />
      );

    case "daily-deals": {
      const fromFlash = c.source === "flash-sale";

      const base = fromFlash
        ? data.flashProducts
        : sortProducts(pickedProducts(c, data), c.sort);

      // Ensure HomeCollection receives complete ProductProps objects.
      const products = resolveProducts(uniqueById(base), data);

      return (
        <HomeCollection
          id="daily-deals-section"
          icon="bolt"
          tileClassName="bg-badge-flash/10 text-badge-flash"
          title={str(c.title, "Daily Deals")!}
          subtitle={str(c.subtitle)}
          badges={[
            {
              text: "DEAL",
              className: "bg-badge-flash text-white",
            },
          ]}
          banner={bannerOf(c, str(c.title, "Daily Deals")!)}
          products={limitList(products, num(c.limit))}
        />
      );
    }

    case "seasonal-collection": {
      const products = resolveProducts(
        uniqueById(sortProducts(pickedProducts(c, data), c.sort)),
        data,
      );

      return (
        <HomeCollection
          id={`seasonal-${s.id}`}
          icon="redeem"
          tileClassName="bg-primary/10 text-primary"
          title={str(c.title, "Seasonal Collection")!}
          subtitle={str(c.subtitle)}
          banner={bannerOf(c, str(c.title, "Seasonal Collection")!)}
          products={limitList(products, num(c.limit))}
        />
      );
    }

    case "trending": {
      const products =
        c.source === "selected"
          ? uniqueById(pickedProducts(c, data))
          : uniqueById(data.trending);
      return (
        <HomeCollection
          id={`trending-${s.id}`}
          icon="trending_up"
          tileClassName="bg-primary/10 text-primary"
          title={str(c.title, "Trending Now")!}
          subtitle={str(c.subtitle)}
          products={limitList(products, num(c.limit))}
        />
      );
    }

    case "community": {
      const cards: CommunityCard[] = (
        Array.isArray(c.cards) ? c.cards : []
      ).filter((x: any) => x && typeof x.title === "string" && x.title.trim());

      return (
        <HomeCommunity title={str(c.title)} text={str(c.text)} cards={cards} />
      );
    }

    case "catalog-gateway":
      return (
        <HomeCatalogGateway
          chips={data.categoryTree
            .slice(0, Math.max(0, Number(c.chipCount ?? 4)))
            .map((cat: any) => cat.name as string)}
          title={str(c.title)}
          text={str(c.text)}
          buttonLabel={str(c.buttonLabel)}
        />
      );

    case "reviews":
      return (
        <HomeReviews
          reviews={data.reviewData.reviews}
          totalReviews={data.reviewData.totalReviews}
          averageRating={data.reviewData.averageRating}
          title={str(c.title)}
          limit={num(c.limit)}
        />
      );

    case "newsletter":
      return <HomeNewsletter title={str(c.title)} text={str(c.text)} />;

    default:
      return null;
  }
}

export default async function HomeLayoutRenderer({
  layout,
  mode,
  presentation = "default",
}: {
  layout: HomeLayout;
  /** live = public "/" (enabled sections only); builder = admin preview. */
  mode: "live" | "builder";
  /** Public-home presentation. Other live previews and builder output keep their existing styling. */
  presentation?: "default" | "storefront";
}) {
  // Live: enabled AND inside the section's optional schedule window.
  // The preview shows everything.
  const now = Date.now();

  const sections =
    mode === "live"
      ? layout.sections.filter(
          (s) => s.enabled && isScheduledNow(s.settings, now),
        )
      : layout.sections;

  const data = await loadHomeData(sections);
  const isStorefrontHome = mode === "live" && presentation === "storefront";

  return (
    // pt-27 clears the fixed header whichever section ends up first.
    <div
      className={`flex flex-col bg-surface-bg pb-16 pt-35 ${
        isStorefrontHome ? "storefront-home gap-8 sm:gap-10" : "gap-6"
      }`}
      {...(mode === "builder" ? { "data-home-layout": "" } : {})}
    >
      {sections.map((s, index) => {
        const node = renderSection(s, data);

        if (mode === "builder") {
          return (
            <BuilderFrame key={s.id} section={s} index={index}>
              {node}
            </BuilderFrame>
          );
        }

        if (node === null) return null;

        return isStorefrontHome ? (
          <div
            key={s.id}
            className="storefront-home-section"
            data-home-section={s.type}
          >
            {node}
          </div>
        ) : (
          <Fragment key={s.id}>{node}</Fragment>
        );
      })}
    </div>
  );
}
