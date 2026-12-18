import Image from "next/image";
import Link from "next/link";
import { safeImageSrc } from "@/lib/slug";
import { PublicShopCard } from "@/services/shopPublicService";

export default function ShopCard({ shop }: { shop: PublicShopCard }) {
  const cover = safeImageSrc(shop.coverImage);
  const logo = safeImageSrc(shop.logo);
  return (
    <Link
      href={`/shops/${shop.slug}`}
      className="group overflow-hidden rounded-xl border border-border-subtle bg-white transition hover:shadow-md"
    >
      <div className="relative aspect-video w-full bg-surface-muted">
        {cover && (
          <Image
            src={cover}
            alt={`${shop.name} cover`}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover"
          />
        )}
      </div>
      <div className="relative px-4 pb-4">
        <div className="-mt-8 mb-2 h-16 w-16 overflow-hidden rounded-xl border-2 border-white bg-white shadow">
          {logo ? (
            <Image src={logo} alt={shop.name} width={64} height={64} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-muted text-xl font-bold text-slate-400">
              {shop.name.charAt(0)}
            </div>
          )}
        </div>
        <h3 className="text-lg font-semibold group-hover:underline">{shop.name}</h3>
        {shop.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{shop.description}</p>}
        <p className="mt-3 text-xs text-slate-500">
          {shop._count.products} products · {shop._count.categories} categories · {shop._count.brands} brands
        </p>
      </div>
    </Link>
  );
}
