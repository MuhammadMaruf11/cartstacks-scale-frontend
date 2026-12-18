"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import ContactAddressForm from "../_components/ContactAddressForm";
import { useContactAddress } from "@/hooks/useContactAdmin";

export default function EditContactAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useContactAddress(id);
  const address = data?.data ?? data;

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Contact Address" description="Update the details and save your changes." backHref="/admin/settings/contact-address" backLabel="Back to contact addresses" />
            <ContactAddressForm initialValues={address} isEditMode={true} addressId={id} />
    </div>
  );
}
