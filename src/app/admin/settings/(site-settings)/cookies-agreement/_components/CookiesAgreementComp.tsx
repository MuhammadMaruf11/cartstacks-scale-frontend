"use client";

import { Skeleton } from "antd";
import CookiesAgreementForm from "./CookiesAgreementForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "cookies_agreement";

const DEFAULTS = {
  status: "yes" as const,
  agreementText:
    "<p>We use cookies to improve your experience on our website. By browsing this website, you agree to our use of cookies.</p>",
};

export default function CookiesAgreementComp() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending } = useSaveSiteSetting(SETTING_KEY);

  const initialValues = { ...DEFAULTS, ...(data?.data?.value ?? data?.value ?? {}) };

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="">
      <div className=" mx-auto">
        <CookiesAgreementForm initialValues={initialValues} onFinish={(values: any) => save(values)} isSaving={isPending} />
      </div>
    </div>
  );
}
