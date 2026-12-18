"use client";

import { Skeleton } from "antd";
import ThemeColorsForm from "./ThemeColorsForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "theme_colors";

const DEFAULTS = {
  primaryColor: "#2563eb",
  secondaryColor: "#0f172a",
  accentColor: "#f59e0b",
  backgroundColor: "#f8fafc",
  textColor: "#334155",
  successColor: "#10b981",
  dangerColor: "#ef4444",
};

export default function ThemeColorsComp() {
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
        <ThemeColorsForm initialValues={initialValues} onFinish={(values: any) => save(values)} isSaving={isPending} />
      </div>
    </div>
  );
}
