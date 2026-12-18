/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Skeleton } from "antd";
import BasicInformationForm from "./BasicInformationForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "basic_information";

export default function BasicInformationComp() {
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
        <BasicInformationForm
          initialValues={initialValues}
          onFinish={handleSave}
          isSaving={isPending}
        />
      </div>
    </div>
  );
}
