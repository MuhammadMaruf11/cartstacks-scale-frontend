"use client";

import { useState } from "react";
import type { ProductProps } from "@/types";
import HomeSectionHeader from "./HomeSectionHeader";
import LiveProductTile from "./LiveProductTile";
import ProductRail from "./ProductRail";

export interface CategoryTab {
  key: string;
  label: string;
  products: ProductProps[];
}

// "Category-wise Products": pill tabs (real top-level categories that have
// products) filter a rolling rail of real products.
export default function HomeCategoryProducts({
  tabs,
  title = "Category-wise Products",
  subtitle = "Browse products across our categories",
}: {
  tabs: CategoryTab[];
  title?: string;
  subtitle?: string;
}) {
  const [activeKey, setActiveKey] = useState<string>(tabs[0]?.key ?? "");
  if (tabs.length === 0) return null;
  const active = tabs.find((t) => t.key === activeKey) ?? tabs[0];

  return (
    <section
      id="category-wise-products-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden"
    >
      <HomeSectionHeader
        icon="grid_view"
        tileClassName="bg-orange-100 text-primary"
        title={title}
        subtitle={subtitle}
        href="/categories"
        linkLabel="Explore All Categories"
      />

      <div className="no-scrollbar overflow-x-auto px-4 py-1" role="tablist">
        <div className="flex items-center gap-2 whitespace-nowrap text-[12px] font-semibold">
          {tabs.map((tab) => {
            const isActive = tab.key === active.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveKey(tab.key)}
                className={`hp-press min-h-11 rounded-full px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isActive
                    ? "bg-primary font-bold text-white shadow-xs"
                    : "border border-border-subtle bg-white text-text-secondary transition-colors hover:bg-surface-muted hover:text-secondary"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <ProductRail
        key={active.key}
        items={active.products.map((product, i) => (
          <LiveProductTile
            key={product.id ?? product.slug ?? i}
            product={product}
          />
        ))}
      />
    </section>
  );
}
