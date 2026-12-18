import { createSection, DEFAULT_TRUST_GUARANTEE } from "./registry";
import type { HomeLayout, HomeSectionInstance } from "./types";

// The layout used when nothing has been published yet. It reproduces the
// Homepage exactly as it was before the builder existed — including the
// admin's existing "product_sections" list, converted into Product Collection
// sections — so introducing the builder changes nothing visually.

interface LegacyProductSection {
  id: string;
  title: string;
  filterType: string;
  categoryId?: string;
  sortIndex: number;
  status: "active" | "inactive";
}

const LEGACY_DEFAULTS: LegacyProductSection[] = [
  { id: "default-1", title: "New Collection", filterType: "new-collection", sortIndex: 1, status: "active" },
  { id: "default-2", title: "Featured Products", filterType: "featured", sortIndex: 2, status: "active" },
];

export function buildDefaultLayout(productSectionsSetting?: unknown): HomeLayout {
  const raw = (productSectionsSetting as { sections?: LegacyProductSection[] } | null)?.sections;
  const legacy = (Array.isArray(raw) && raw.length > 0 ? raw : LEGACY_DEFAULTS)
    .filter((s) => s.status === "active" && s.filterType !== "best-selling")
    .sort((a, b) => a.sortIndex - b.sortIndex);

  const productSections: HomeSectionInstance[] = legacy.map((s) => {
    const source =
      s.filterType === "subcategory" || s.filterType === "childCategory"
        ? "category"
        : s.filterType;
    const inst = createSection("product-section", {
      title: s.title,
      source,
      categoryId: s.categoryId ?? null,
    });
    inst.id = `legacy-${s.id}`;
    return inst;
  });

  const trustDelivery = createSection("trust-strip");
  const trustGuarantee = createSection("trust-strip", { items: DEFAULT_TRUST_GUARANTEE });

  return {
    version: 1,
    revision: 0,
    sections: [
      createSection("hero"),
      createSection("categories"),
      createSection("flash-sale"),
      createSection("campaign"),
      createSection("best-selling"),
      ...productSections,
      createSection("accessories"),
      createSection("top-rated"),
      createSection("category-tabs"),
      trustDelivery,
      createSection("shop-showcase"),
      createSection("clearance"),
      createSection("catalog-gateway"),
      createSection("reviews"),
      trustGuarantee,
      createSection("newsletter"),
    ],
  };
}
