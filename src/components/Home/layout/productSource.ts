/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ProductProps } from "@/types";
import type { HomeData } from "./loadHomeData";

// Product selection for a section instance, from its saved settings.
// Supports best-selling / featured / new / accessories / category subtree,
// hand-picked products, sorting and per-section limits.

function subtreeIdsOf(tree: any[], rootId: string): Set<string> {
  const out = new Set<string>();

  const walk = (nodes: any[]): boolean => {
    for (const n of nodes) {
      if (n.id === rootId) {
        const collect = (m: any) => {
          out.add(m.id);
          (m.children ?? []).forEach(collect);
        };

        collect(n);
        return true;
      }

      if (walk(n.children ?? [])) return true;
    }

    return false;
  };

  walk(tree);

  if (out.size === 0) out.add(rootId);

  return out;
}

/**
 * Keeps the first occurrence of each valid product ID.
 * Supports ProductProps where id is optional.
 */
export function uniqueById<T extends { id?: string | undefined }>(
  list: readonly T[],
): T[] {
  const seen = new Set<string>();

  return list.filter((product) => {
    const id = product.id;

    if (typeof id !== "string" || !id.trim()) {
      return false;
    }

    if (seen.has(id)) {
      return false;
    }

    seen.add(id);
    return true;
  });
}

export function filterProducts(
  data: HomeData,
  source: string,
  opts: {
    categoryId?: string | null;
    picked?: any[];
  } = {},
): ProductProps[] {
  const { products, rawBySlug, categoryTree, extraProducts } = data;

  switch (source) {
    case "best-selling":
      return products.filter((p) => rawBySlug.get(p.slug!)?.isBestSelling);

    case "featured":
      return products.filter((p) => p.featured);

    case "new-collection":
      return products.filter((p) => rawBySlug.get(p.slug!)?.isNew);

    case "accessories":
      return products.filter((p) =>
        rawBySlug
          .get(p.slug!)
          ?.category?.name?.toLowerCase()
          .includes("accessor"),
      );

    case "category":
    case "subcategory":
    case "childCategory": {
      if (!opts.categoryId) return [];

      const ids = subtreeIdsOf(categoryTree, opts.categoryId);

      return products.filter((p) => {
        const categoryId = rawBySlug.get(p.slug!)?.category?.id;

        return !!categoryId && ids.has(categoryId);
      });
    }

    case "selected": {
      const byId = new Map(
        products
          .filter(
            (p): p is ProductProps & { id: string } =>
              typeof p.id === "string" && p.id.trim().length > 0,
          )
          .map((p) => [p.id, p]),
      );

      const resolved = (opts.picked ?? [])
        .map((item) => {
          const id = typeof item === "string" ? item : item?.id;

          // Use the complete product from the current data source.
          // Do not trust potentially incomplete saved product objects.
          if (!id || typeof id !== "string") return null;

          return byId.get(id) ?? extraProducts.get(id) ?? null;
        })
        .filter((product): product is ProductProps => {
          return (
            product !== null &&
            typeof product.id === "string" &&
            product.id.trim().length > 0
          );
        });

      return uniqueById(resolved);
    }

    default:
      return [];
  }
}

export function sortProducts(
  list: ProductProps[],
  sort?: string,
): ProductProps[] {
  const copy = [...list];

  switch (sort) {
    case "newest":
      return copy.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );

    case "price_asc":
      return copy.sort((a, b) => (a.costPrice ?? 0) - (b.costPrice ?? 0));

    case "price_desc":
      return copy.sort((a, b) => (b.costPrice ?? 0) - (a.costPrice ?? 0));

    case "name_asc":
      return copy.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));

    default:
      return copy;
  }
}

export const limitList = <T>(list: T[], limit?: number | null): T[] => {
  return limit && limit > 0 ? list.slice(0, limit) : list;
};
