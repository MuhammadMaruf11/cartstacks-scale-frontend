"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import PolicyForm from "../_components/PolicyForm";
import { usePolicy } from "@/hooks/usePolicies";

export default function EditPolicyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = usePolicy(id);
  const policy = data?.data ?? data;

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Policy" description="Update the details and save your changes." backHref="/admin/settings/policy-setup" backLabel="Back to policies" />
            <PolicyForm initialValues={policy} isEditing={true} policyId={id} />
    </div>
  );
}
