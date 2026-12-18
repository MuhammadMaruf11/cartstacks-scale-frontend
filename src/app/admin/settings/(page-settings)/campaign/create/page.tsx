"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { useRouter } from "next/navigation";
import CampaignForm from "../_components/CampaignForm";
import { useCreateCampaign } from "@/hooks/useCampaign";

export default function CreateCampaignPage() {
  const router = useRouter();
  const { mutate: createCampaign, isPending } = useCreateCampaign();

  const handleCreate = (values: any) => {
    createCampaign(values, {
      onSuccess: () => router.push("/admin/settings/campaign"),
    });
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Campaign" description="Fill in the details and save." backHref="/admin/settings/campaign" backLabel="Back to campaigns" />
            <div className="mx-auto">
        <CampaignForm initialValues={{}} onFinish={handleCreate} isSaving={isPending} />
      </div>
    </div>
  );
}
