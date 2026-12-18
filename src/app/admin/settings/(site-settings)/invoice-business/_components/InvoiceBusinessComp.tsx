/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Skeleton } from "antd";
import InvoiceBusinessForm from "./InvoiceBusinessForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";
import { INVOICE_BUSINESS_SETTING_KEY } from "@/lib/invoiceBusiness";

// PHASE 12C-A-F2 - reuses the existing key/value Settings architecture (same hooks, same endpoints, admin-only). The backend
// validates and normalises this key on save (name / contact limits, https logo on an allowed image host, registration numbers).
export default function InvoiceBusinessComp() {
  const { data, isLoading } = useSiteSetting(INVOICE_BUSINESS_SETTING_KEY);
  const { mutate: save, isPending } = useSaveSiteSetting(INVOICE_BUSINESS_SETTING_KEY);
  const initialValues = data?.data?.value ?? data?.value ?? {};

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }
  return <InvoiceBusinessForm initialValues={initialValues} isSaving={isPending} onFinish={(values) => save(values)} />;
}
