/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Skeleton } from "antd";
import SeoSetupForm from "./SeoSetupForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "seo_setup";

const DEFAULTS = {
  metaTitle: "",
  metaDescription: "",
  metaKeywords: [] as string[],
  metaImages: [] as { category: string; images: string[] }[],
  canonicalUrl: "",
  authorName: "",
};

export default function SeoSetupComp() {
  const { data, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: save, isPending } = useSaveSiteSetting(SETTING_KEY);

  const saved = data?.data?.value ?? data?.value ?? {};

  // Backward compatibility for settings saved before this change:
  // `metaKeywords` used to be a single comma-separated string, and
  // `metaImage` used to be a single image URL. Neither is dropped —
  // they're normalized into the new shapes (an array of keywords, and one
  // "General" category holding the previously-configured image) so an
  // admin who already configured these doesn't lose them just because the
  // input type changed.
  const metaKeywords = Array.isArray(saved.metaKeywords)
    ? saved.metaKeywords
    : typeof saved.metaKeywords === "string" && saved.metaKeywords.trim()
      ? saved.metaKeywords.split(",").map((k: string) => k.trim()).filter(Boolean)
      : DEFAULTS.metaKeywords;

  const metaImages = Array.isArray(saved.metaImages)
    ? saved.metaImages
    : typeof saved.metaImage === "string" && saved.metaImage
      ? [{ category: "General", images: [saved.metaImage] }]
      : DEFAULTS.metaImages;

  const initialValues = {
    ...DEFAULTS,
    ...saved,
    metaKeywords,
    metaImages,
  };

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
      <div className=" mx-auto">
        <SeoSetupForm
          initialValues={initialValues}
          onFinish={handleSave}
          isSaving={isPending}
        />
      </div>
    </div>
  );
}
