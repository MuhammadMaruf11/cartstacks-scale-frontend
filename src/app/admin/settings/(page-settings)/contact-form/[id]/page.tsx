import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
/* eslint-disable @typescript-eslint/no-explicit-any */


import { use } from "react";
import { Skeleton } from "antd";
import ContactForm from "../_components/ContactForm";
import { useContactFormFields } from "@/hooks/useContactAdmin";

export default function EditContactFormFieldPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, isLoading } = useContactFormFields();
  const fields = data?.data?.data ?? data?.data ?? [];
  const field = fields.find((f: any) => f.id === id);

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Contact Form Subject" description="Update the details and save your changes." backHref="/admin/settings/contact-form" backLabel="Back to contact form" />
            <ContactForm initialValues={field} isEditMode={true} fieldId={id} />
    </div>
  );
}
