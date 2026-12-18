"use client";

import EntityShopsPanel from "./EntityShopsPanel";
import RelatedProductsTable from "./RelatedProductsTable";

// Shown under the category edit forms (category, sub-category and child
// category): which shops carry it and which products use it. Parent/child
// relationships are not touched here — only Shop links.
export default function CategoryEcosystemPanel({ id }: { id: string }) {
  return (
    <div className="admin-card mt-6 space-y-6">
      <section>
        <h3 className="admin-section-title">Shops</h3>
        <EntityShopsPanel kind="category" id={id} />
      </section>
      <section>
        <h3 className="admin-section-title">Products in this category</h3>
        <RelatedProductsTable filter={{ categoryId: id }} />
      </section>
    </div>
  );
}
