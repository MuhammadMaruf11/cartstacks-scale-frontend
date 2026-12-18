"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { useRouter } from "next/navigation";
import FlashSaleForm from "../_components/FlashSaleForm";
import { useCreateFlashSale } from "@/hooks/useFlashSale";

export default function CreateFlashSalePage() {
  const router = useRouter();
  const { mutate: createFlashSale, isPending } = useCreateFlashSale();

  const handleCreate = (values: any) => {
    createFlashSale(values, {
      onSuccess: () => router.push("/admin/settings/flash-sale"),
    });
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Flash Sale" description="Fill in the details and save." backHref="/admin/settings/flash-sale" backLabel="Back to flash sales" />
            <div className="mx-auto">
        <FlashSaleForm initialValues={{}} onFinish={handleCreate} isSaving={isPending} />
      </div>
    </div>
  );
}
