import Link from "next/link";
import { PublicShop, ShopCategoryNode } from "@/services/shopPublicService";

// Scoped navigation for ONE shop: its own category tree and its own brands —
// never the global category list. Every link keeps the other active filter.
export default function ShopSidebar({
  shop,
  activeCategory,
  activeBrand,
  categoryKeyOf,
  search,
}: {
  shop: PublicShop;
  activeCategory?: string; // the key currently used in the URL (slug or id)
  activeBrand?: string; // brand slug
  categoryKeyOf: (node: ShopCategoryNode) => string;
  search?: string; // active product search — kept when switching filters
}) {
  const href = (category?: string, brand?: string) => {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    if (brand) qs.set("brand", brand);
    if (search) qs.set("search", search);
    const s = qs.toString();
    return s ? `/shops/${shop.slug}?${s}` : `/shops/${shop.slug}`;
  };

  const renderNodes = (nodes: ShopCategoryNode[], depth = 0) => (
    <ul className={depth ? "ml-3 space-y-1 border-l pl-3 border-border-subtle" : "space-y-1"}>
      {nodes.map((n) => {
        const key = categoryKeyOf(n);
        const active = activeCategory === key;
        return (
          <li key={n.id}>
            <Link
              href={href(key, activeBrand)}
              className={`block ${active ? "font-semibold text-secondary" : "text-slate-600 hover:text-primary"}`}
              aria-current={active ? "true" : undefined}
            >
              {n.name}
              <span className="ml-1 text-xs text-slate-400">({n.productCount})</span>
            </Link>
            {n.children.length > 0 && renderNodes(n.children, depth + 1)}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-6 text-sm">
      {(activeCategory || activeBrand || search) && (
        <Link href={`/shops/${shop.slug}`} className="inline-block text-xs text-slate-500 underline hover:text-primary">
          Clear filters
        </Link>
      )}

      <div>
        <h3 className="mb-3 font-bold">Categories</h3>
        {shop.categories.length > 0 ? (
          renderNodes(shop.categories)
        ) : (
          <p className="text-slate-400">This shop has no categories yet.</p>
        )}
      </div>

      <div>
        <h3 className="mb-3 font-bold">Brands</h3>
        {shop.brands.length > 0 ? (
          <ul className="space-y-1">
            {shop.brands.map((b) => {
              const active = activeBrand === b.slug;
              return (
                <li key={b.id}>
                  <Link
                    href={href(activeCategory, active ? undefined : b.slug)}
                    className={`flex items-center justify-between ${
                      active ? "font-semibold text-secondary" : "text-slate-600 hover:text-primary"
                    }`}
                    aria-current={active ? "true" : undefined}
                  >
                    <span>{b.name}</span>
                    <span className="text-xs text-slate-400">{b.productCount}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-slate-400">This shop has no brands yet.</p>
        )}
      </div>
    </div>
  );
}
