import Image from "next/image";
import Link from "next/link";
import { safeImageSrc } from "@/lib/slug";
import { PublicBrandCard } from "@/services/shopPublicService";

export default function BrandCard({ brand }: { brand: PublicBrandCard }) {
  const logo = safeImageSrc(brand.logo);
  return (
    <div className="rounded-xl border border-border-subtle bg-white p-4 transition hover:shadow-md">
      <Link href={`/brands/${brand.slug}`} className="block">
        <div className="mb-3 flex h-20 items-center justify-center rounded-lg bg-surface-bg">
          {logo ? (
            <Image src={logo} alt={brand.name} width={160} height={64} className="max-h-16 w-auto object-contain" />
          ) : (
            <span className="text-2xl font-bold text-gray-300">{brand.name.charAt(0)}</span>
          )}
        </div>
        <h3 className="font-semibold hover:underline">{brand.name}</h3>
        <p className="text-xs text-slate-500">{brand.productCount} products</p>
      </Link>
      {/* Shop context: which shops carry this brand */}
      {brand.shops.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {brand.shops.map((s) => (
            <Link
              key={s.id}
              href={`/shops/${s.slug}?brand=${brand.slug}`}
              className="rounded-full border border-border-subtle px-2 py-0.5 text-[11px] text-slate-600 hover:border-secondary hover:text-primary"
            >
              {s.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
