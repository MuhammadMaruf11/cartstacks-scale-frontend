/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Skeleton } from "antd";
import SocialMediaLinkForm from "./SocialMediaLinkForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "social_media_link";

export default function SocialMediaLinkComp() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending } = useSaveSiteSetting(SETTING_KEY);

  const initialValues = data?.data?.value ?? data?.value ?? {};

  const handleSave = (values: any) => {
    save(values);
  };

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  return (
    <div className="">
      <div className="mx-auto">
        <SocialMediaLinkForm
          initialValues={initialValues}
          onFinish={handleSave}
          isSaving={isPending}
        />
      </div>
    </div>
  );
}
