"use client";

import { Alert, Button, Skeleton } from "antd";
import ThemeColorsForm from "./ThemeColorsForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";
import { normalizeStorefrontAppearance, STOREFRONT_APPEARANCE_DEFAULTS } from "@/config/storefrontAppearance";
import { useMemo } from "react";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";

const SETTING_KEY = "theme_colors";
const EMPTY_SETTING: Record<string, unknown> = {};

export default function ThemeColorsComp() {
  const { data, isLoading, isFetching, isError, error, refetch } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending } = useSaveSiteSetting(SETTING_KEY);
  const stored = data?.data?.value ?? data?.value ?? EMPTY_SETTING;
  const initialValues = useMemo(() => normalizeStorefrontAppearance(stored), [stored]);
  const settingMissing = isError && apiErrorStatus(error) === 404;

  if (isLoading) return <div className="admin-card"><Skeleton active paragraph={{ rows: 8 }} /></div>;
  if (isError && !settingMissing) {
    return (
      <div className="admin-card space-y-4">
        <Alert
          type="error"
          showIcon
          message="Storefront appearance could not be loaded"
          description={apiErrorMessage(error, "Your saved appearance settings could not be verified. Retry before making changes.")}
        />
        <Button onClick={() => void refetch()} loading={isFetching}>Retry loading settings</Button>
      </div>
    );
  }

  return (
    <ThemeColorsForm
      initialValues={initialValues}
      isSaving={isPending}
      onFinish={(values) => save(values)}
      onReset={() => save(STOREFRONT_APPEARANCE_DEFAULTS)}
    />
  );
}
