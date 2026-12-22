/* eslint-disable @typescript-eslint/no-explicit-any */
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
      <div className="admin-card rounded-xl border border-border-subtle p-6 space-y-6">
        <Skeleton active title={{ width: 200 }} paragraph={{ rows: 4 }} />
        <div className="border-t border-border-subtle/70" />
        <Skeleton active title={{ width: 220 }} paragraph={{ rows: 4 }} />
        <div className="border-t border-border-subtle/70" />
        <Skeleton active title={{ width: 200 }} paragraph={{ rows: 4 }} />
      </div>
    );
  }

  return (
    <div className="w-full">
      <CustomScriptForm
        initialValues={initialValues}
        onFinish={(values: any) => save(values)}
        isSaving={isPending}
      />
    </div>
  );
}
