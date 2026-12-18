"use client";
import ProductSectionTable from "./ProductSectionsTable";
import Link from "next/link";

export default function ProductSectionsComp() {
  return (
    <div className="space-y-6">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">
          {" "}
          Product Sections Management
        </h1>
<p className="admin-page-desc">Product sections displayed on the storefront homepage.</p>
</div>
        <Link
          href="/admin/settings/product-sections/create"
          className="admin-btn admin-btn-primary"
        >
          <svg
            className="w-5 h-5 mr-1"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
            />
          </svg>
          Add New Product Section
        </Link>
      </div>

      <div className="rounded-lg border border-badge-flash/30 bg-badge-flash/10 p-3 text-sm text-badge-flash">
        The Homepage is now arranged in the{" "}
        <Link href="/admin/homepage-builder" className="font-semibold underline">
          Homepage Builder
        </Link>
        . Until a layout is saved there, these sections are used as before. Once the
        builder has a layout, a section created here does <b>not</b> appear on the Homepage by itself: open the
        builder, click “Add section” and choose “Add to Homepage” under existing Product Sections.
      </div>

      <ProductSectionTable />
    </div>
  );
}
