"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import PopupModalForm from "../_components/PopupModalForm";
import { usePopupModal } from "@/hooks/usePopupModal";

export default function EditPopupModalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = usePopupModal(id);
  const popup = data?.data ?? data;

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Popup" description="Update the details and save your changes." backHref="/admin/settings/popup-modal" backLabel="Back to popups" />
            <PopupModalForm initialValues={popup} isEditMode={true} popupId={id} />
    </div>
  );
}
