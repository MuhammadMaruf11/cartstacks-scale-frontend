"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import BannerForm from "../_components/BannerForm";
import { useBanner } from "@/hooks/useBanners";

export default function EditBannerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useBanner(id);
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
      <AdminPageHeader title="Edit Banner" description="Update the details and save your changes." backHref="/admin/settings/banner" backLabel="Back to banners" />
            <BannerForm initialValues={banner} isEditMode={true} bannerId={id} />
    </div>
  );
}
