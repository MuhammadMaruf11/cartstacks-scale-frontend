/* eslint-disable @typescript-eslint/no-explicit-any */
import Image from "next/image";
import Link from "next/link";
import { getCategoryTree } from "@/services/categoryPublicService";
import HomeIcon from "../HomeIcon";
import ProductRail from "../ProductRail";
import HomeSectionHeader from "../HomeSectionHeader";

// "Featured Categories" marquee — the real category tree (root level), same
// source and links as before.
export default async function CategorySection({
  title = "Featured Categories",
  parentCategoryId,
  limit,
}: {
  title?: string;
  /** Show this category's children instead of the root categories. */
  parentCategoryId?: string | null;
  limit?: number | null;
} = {}) {
  const rootCategories: any[] = (await getCategoryTree()) ?? [];
  const findNode = (nodes: any[], id: string): any | null => {
    for (const n of nodes) {
      if (n.id === id) return n;
      const hit = findNode(n.children ?? [], id);
      if (hit) return hit;
    }
    return null;
  };
  let displayCategories: any[] = rootCategories;
  if (parentCategoryId) {
    displayCategories = findNode(rootCategories, parentCategoryId)?.children ?? [];
  }
  if (limit && limit > 0) displayCategories = displayCategories.slice(0, limit);

  if (displayCategories.length === 0) return null;


  const items = displayCategories.map((cat) => (
    <Link
      key={cat.id}
      href={`/categories/${cat.slug}`}
      className="hp-lift flex w-19 shrink-0 flex-col items-center gap-1.5"
    >
      <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-border-subtle bg-white text-secondary shadow-xs">
        {cat.image ? (
          <Image
            src={cat.image}
            alt=""
            fill
            sizes="56px"
            className="object-cover"
          />
        ) : (
          <HomeIcon name="category" className="text-[26px]" />
        )}
      </div>
      <span className="line-clamp-2 text-center text-[11px] font-medium leading-tight text-primary">
        {cat.name}
      </span>
    </Link>
  ));

  return (
    <section
      id="category-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-2 overflow-hidden"
    >
      <HomeSectionHeader
        title={title}
        href="/categories"
        linkLabel="Explore"
      />
      <ProductRail
        items={items}
        fade
        secondsPerItem={4}
        minLoopItems={8}
        itemWidth={88}
      />
    </section>
  );
}
