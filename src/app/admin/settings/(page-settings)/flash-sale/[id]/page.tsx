"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "antd";
import FlashSaleForm from "../_components/FlashSaleForm";
import { useFlashSaleDetail, useUpdateFlashSale } from "@/hooks/useFlashSale";

export default function EditFlashSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, isLoading } = useFlashSaleDetail(id);
  const { mutate: updateFlashSale, isPending } = useUpdateFlashSale();

  const flashSale = data?.data ?? data;

  const handleUpdate = (values: any) => {
    updateFlashSale(
      { id, data: values },
      { onSuccess: () => router.push("/admin/settings/flash-sale") },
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
      <AdminPageHeader title="Edit Flash Sale" description="Update the details and save your changes." backHref="/admin/settings/flash-sale" backLabel="Back to flash sales" />
            <div className="mx-auto">
        <FlashSaleForm initialValues={flashSale} onFinish={handleUpdate} isSaving={isPending} />
      </div>
    </div>
  );
}
