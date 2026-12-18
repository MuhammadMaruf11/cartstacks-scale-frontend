"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import { useProductSections } from "@/hooks/useProductSections";
import ProductSectionsForm from "../_components/ProductSectionsForm";

export default function EditProductSectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { sections, isLoading } = useProductSections();
  const sectionData = sections.find((item) => item.id === id);

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Product Section" description="Update the details and save your changes." backHref="/admin/settings/product-sections" backLabel="Back to product sections" />
            <ProductSectionsForm initialValues={sectionData} isEditMode={true} />
    </div>
  );
}
