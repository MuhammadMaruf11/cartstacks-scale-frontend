// Browser harness entry. REAL code under test: categories/_components (ProductComp), components/shop/ProductFilters,
// lib/productFilters, hooks/useBodyScrollLock, components/shop/LoadError. STAND-INS: next/navigation + next/link (history-backed
// router whose push runs in a React transition, like Next), antd Select (native <select>), ProductCard (plain article) and the
// server page (below: the same parse -> API params -> props steps as products/page.tsx, against an in-memory fake API).
import { Suspense, use, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ProductComp from "@/app/(pages)/categories/_components";
import { flattenCategories, parseFilters, toApiParams } from "@/lib/productFilters";
import { NavProvider, useNav } from "./stubs-next-navigation.jsx";
import { products, categoryTree, brands, parentOf } from "./fixture.mjs";

const cache = new Map();
function fetchPage(url, n) {
  const key = `${n}:${url}`;
  if (cache.has(key)) return cache.get(key);
  const sp = new URLSearchParams(url.split("?")[1] ?? "");
  const cfg = (window.__cfg ??= {});
  const p = (async () => {
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const limit = Number(sp.get("limit")) || 12;
    const sortBy = ["newest", "price_asc", "price_desc", "best_selling"].includes(sp.get("sortBy") ?? "") ? sp.get("sortBy") : "newest";
    const search = sp.get("search") || undefined;
    const filters = parseFilters(sp);
    const apiParams = { page, limit, sortBy, ...(search && { search }), ...toApiParams(filters) };
    (window.__requests ??= []).push(apiParams);
    await new Promise((r) => setTimeout(r, cfg.delay ?? 0));
    let result = null;
    if (!cfg.failProducts) {
      let list = products.filter((x) => {
        if (apiParams.categoryId) {
          const ok = x.categoryId === apiParams.categoryId || parentOf[x.categoryId] === apiParams.categoryId;
          if (!ok) return false;
        }
        if (apiParams.brandId && x.brandId !== apiParams.brandId) return false;
        if (apiParams.minPrice && x.price < Number(apiParams.minPrice)) return false;
        if (apiParams.maxPrice && x.price > Number(apiParams.maxPrice)) return false;
        if (apiParams.stockStatus === "in_stock" && !(x.stock > 0)) return false;
        if (apiParams.stockStatus === "out_of_stock" && x.stock > 0) return false;
        if (search && !x.name.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      });
      const by = {
        newest: (a, b) => b.createdRank - a.createdRank,
        price_asc: (a, b) => a.price - b.price || b.createdRank - a.createdRank,
        price_desc: (a, b) => b.price - a.price || b.createdRank - a.createdRank,
        best_selling: (a, b) => b.sold - a.sold || b.createdRank - a.createdRank,
      }[sortBy];
      list = [...list].sort(by);
      result = {
        data: list.slice((page - 1) * limit, page * limit),
        meta: { total: list.length, page, limit, totalPages: Math.ceil(list.length / limit) },
      };
    }
    return { filters, sortBy, result, brandsFailed: !!cfg.failBrands };
  })();
  cache.set(key, p);
  return p;
}

function Page() {
  const { nav } = useNav();
  const d = use(fetchPage(nav.url, nav.n));
  const basePath = nav.url.split("?")[0];
  return (
    <ProductComp
      products={d.result?.data ?? []}
      meta={d.result?.meta ?? { total: 0, page: 1, limit: 12, totalPages: 0 }}
      sortBy={d.sortBy}
      basePath={basePath}
      rootCategories={categoryTree}
      loadError={!d.result}
      filters={{
        applied: d.filters,
        categories: flattenCategories(categoryTree),
        brands: d.brandsFailed ? [] : brands,
        brandsFailed: d.brandsFailed,
      }}
    />
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <NavProvider>
      <Suspense fallback={<p data-testid="initial-loading">Loading…</p>}>
        <Page />
      </Suspense>
    </NavProvider>
  </StrictMode>,
);
