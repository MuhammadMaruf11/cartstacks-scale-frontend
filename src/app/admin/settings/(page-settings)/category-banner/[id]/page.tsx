"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import CategoryBannerForm from "../_components/CategoryBannerForm";
import { useCategoryBanner } from "@/hooks/useCategoryBanners";

export default function EditCategoryBannerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useCategoryBanner(id);
  const banner = data?.data ?? data;

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Category Banner" description="Update the details and save your changes." backHref="/admin/settings/category-banner" backLabel="Back to category banners" />
            <CategoryBannerForm initialValues={banner} isEditMode={true} bannerId={id} />
    </div>
  );
}
