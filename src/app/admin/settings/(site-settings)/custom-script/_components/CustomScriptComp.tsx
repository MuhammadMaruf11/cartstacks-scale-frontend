"use client";

import { Skeleton } from "antd";
import CustomScriptForm from "./CustomScriptForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "custom_script";

export default function CustomScriptComp() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending } = useSaveSiteSetting(SETTING_KEY);

  const initialValues = data?.data?.value ?? data?.value ?? {};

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
        <CustomScriptForm initialValues={initialValues} onFinish={(values: any) => save(values)} isSaving={isPending} />
      </div>
    </div>
  );
}
