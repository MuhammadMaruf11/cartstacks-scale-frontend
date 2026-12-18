import Image from "next/image";
import Link from "next/link";
import { safeImageSrc } from "@/lib/slug";
import type { ProductProps } from "@/types";
import HomeSectionHeader, { type HeaderBadge } from "./HomeSectionHeader";
import LiveProductTile from "./LiveProductTile";
import ProductRail from "./ProductRail";

export interface CollectionBannerProps {
  image?: string;
  href?: string;
  label?: string;
  alt: string;
}

// Optional admin banner shown above a product rail. Only a validated image URL is rendered.
export function CollectionBanner({ image, href, label, alt }: CollectionBannerProps) {
  const src = safeImageSrc(image);
  if (!src) return null;
  const pic = (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-surface-muted">
      <Image src={src} alt={alt} fill sizes="(min-width: 1280px) 1280px, 100vw" className="object-cover" />
      {href && label ? (
        <span className="absolute bottom-3 right-3 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-text-primary shadow">
          {label}
        </span>
      ) : null}
    </div>
  );
  return href ? <Link href={href}>{pic}</Link> : pic;
}

// One product rail with header + optional banner. Used by Daily Deals and Seasonal Collection
// (Clearance keeps its own discount rules and reuses CollectionBanner).
export default function HomeCollection({
  id,
  icon,
  tileClassName,
  title,
  subtitle,
  badges,
  banner,
  products,
  href = "/products",
  linkLabel = "View All Products",
}: {
  id: string;
  icon: string;
  tileClassName: string;
  title: string;
  subtitle?: string;
  badges?: HeaderBadge[];
  banner?: CollectionBannerProps;
  products: ProductProps[];
  href?: string;
  linkLabel?: string;
}) {
  if (products.length === 0) return null;
  return (
    <section id={id} className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden">
      <HomeSectionHeader
        icon={icon}
        tileClassName={tileClassName}
        title={title}
        badges={badges}
        subtitle={subtitle}
        href={href}
        linkLabel={linkLabel}
      />
      {banner ? <CollectionBanner {...banner} /> : null}
      <ProductRail
        items={products.map((product, i) => (
          <LiveProductTile key={product.id ?? product.slug ?? i} product={product} showCategory />
        ))}
      />
    </section>
  );
}
