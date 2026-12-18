import Link from "next/link";
import { ProductProps } from "@/types";
import HomeIcon from "../HomeIcon";
import LiveProductTile from "../LiveProductTile";
import ProductRail from "../ProductRail";
import FlashSaleCountdown from "./FlashSaleCountdown";

export interface FlashSaleInfo {
  title?: string;
  endsAt?: string;
}

// Flash sale strip: real flash-sale products plus, when provided, the real
// sale title and end time for the countdown.
export default function FlashSaleBanner({
  products = [],
  sale,
  title,
}: {
  products?: ProductProps[];
  sale?: FlashSaleInfo | null;
  /** Admin override of the sale title. */
  title?: string;
}) {
  if (products.length === 0) return null;

  return (
    <section
      id="flash-sale-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-2 overflow-hidden"
    >
      <div className="px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-white p-3 shadow-xs">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-badge-discount/10 text-badge-discount">
              <HomeIcon name="bolt" className="text-[22px]" />
            </div>
            <h3 className="truncate text-[16px] font-bold text-primary">
              {title || sale?.title || "Flash Sale"}
            </h3>
            {sale?.endsAt && <FlashSaleCountdown endsAt={sale.endsAt} />}
          </div>
          <Link
            href="/flash-sale"
            className="flex items-center gap-0.5 text-[12px] font-semibold text-secondary hover:underline"
          >
            View All Flash
            <HomeIcon name="chevron_right" className="text-[16px]" />
          </Link>
        </div>
      </div>

      <ProductRail
        fade
        itemWidth={220}
        items={products.map((product, i) => (
          <LiveProductTile
            key={product.id ?? product.slug ?? i}
            product={product}
            variant="flash"
          />
        ))}
      />
    </section>
  );
}
