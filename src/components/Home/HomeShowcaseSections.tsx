import type { PublicShopCard } from "@/services/shopPublicService";
import type { HomeReviewData } from "@/services/reviewPublicService";
import type { ProductProps } from "@/types";
import HomeCatalogGateway from "./HomeCatalogGateway";
import HomeCategoryProducts, { type CategoryTab } from "./HomeCategoryProducts";
import HomeClearance from "./HomeClearance";
import HomeNewsletter from "./HomeNewsletter";
import HomeReviews from "./HomeReviews";
import HomeShopShowcase from "./HomeShopShowcase";
import HomeTopRated from "./HomeTopRated";
import HomeTrustStrip from "./HomeTrustStrip";
import { deliveryTrustItems, guaranteeTrustItems } from "./homeData";

export default function HomeShowcaseSections({
  products,
  shops,
  reviewData,
  categoryTabs,
  categoryChips,
}: {
  products: ProductProps[];
  shops: PublicShopCard[];
  reviewData: HomeReviewData;
  categoryTabs: CategoryTab[];
  categoryChips: string[];
}) {
  return (
    <>
      <HomeTopRated rated={reviewData.rated} />
      <HomeCategoryProducts tabs={categoryTabs} />
      <HomeTrustStrip
        id="official-stores-section"
        items={deliveryTrustItems}
        hoverLift
      />

      {/* Map each shop vertically with Left Cover & Right Products */}
      <HomeShopShowcase shops={shops} products={products} />

      <HomeClearance products={products} />
      <HomeCatalogGateway chips={categoryChips} />
      <HomeReviews
        reviews={reviewData.reviews}
        totalReviews={reviewData.totalReviews}
        averageRating={reviewData.averageRating}
      />
      <HomeTrustStrip items={guaranteeTrustItems} />
      <HomeNewsletter />
    </>
  );
}
