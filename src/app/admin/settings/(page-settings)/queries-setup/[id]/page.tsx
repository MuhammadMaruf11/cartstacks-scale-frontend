"use client";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";

import { use } from "react";
import { Skeleton } from "antd";
import QueriesSetupForm from "../_components/QueriesSetupForm";
import { useQueryDetail } from "@/hooks/useQueriesAdmin";

export default function EditQueryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useQueryDetail(id);
  const query = data?.data ?? data;

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit FAQ" description="Update the details and save your changes." backHref="/admin/settings/queries-setup" backLabel="Back to faq management" />
            <QueriesSetupForm initialValues={query} isEditMode={true} queryId={id} />
    </div>
  );
}
