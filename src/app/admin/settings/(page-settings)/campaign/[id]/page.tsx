"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "antd";
import CampaignForm from "../_components/CampaignForm";
import { useCampaignDetail, useUpdateCampaign } from "@/hooks/useCampaign";

export default function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, isLoading } = useCampaignDetail(id);
  const { mutate: updateCampaign, isPending } = useUpdateCampaign();

  const campaign = data?.data ?? data;

  const handleUpdate = (values: any) => {
    updateCampaign(
      { id, data: values },
      { onSuccess: () => router.push("/admin/settings/campaign") },
    );
  };

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Campaign" description="Update the details and save your changes." backHref="/admin/settings/campaign" backLabel="Back to campaigns" />
            <div className="mx-auto">
        <CampaignForm initialValues={campaign} onFinish={handleUpdate} isSaving={isPending} />
      </div>
    </div>
  );
}
