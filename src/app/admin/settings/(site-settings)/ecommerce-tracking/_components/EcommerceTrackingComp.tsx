/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Skeleton } from "antd";
import EcommerceTrackingForm from "./EcommerceTrackingForm";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

// Secrets (fbAccessToken, ga4ApiSecret) and the FB server-side event
// template (fbEventName/fbActionSource/fbEventSource/fbLeadEventSource —
// configuration for building Conversions API requests, with no storefront
// use case) are stored only under the admin-only "ecommerce_tracking" key.
// The public IDs are mirrored into a separate "tracking_public" key, which
// is the only one ever exposed to the storefront (see backend
// PUBLIC_SETTING_KEYS) — this is deliberate: the generic settings model has
// no per-field access control, so this is a per-key split to keep
// credentials/server-side config off any public route.
const ADMIN_KEY = "ecommerce_tracking";
const PUBLIC_KEY = "tracking_public";

const PUBLIC_FIELDS = ["gtmId", "metaPixelId", "ga4MeasurementId", "tiktokPixelId", "linkedinId", "youtubeChannelId"];

export default function EcommerceTrackingComp() {
  const { data, isLoading } = useSiteSetting(ADMIN_KEY);
  const { mutate: saveAdmin, isPending: savingAdmin } = useSaveSiteSetting(ADMIN_KEY);
  const { mutate: savePublic, isPending: savingPublic } = useSaveSiteSetting(PUBLIC_KEY);

  const initialValues = data?.data?.value ?? data?.value ?? {};

  const handleSave = (values: any) => {
    saveAdmin(values);
    const publicOnly = Object.fromEntries(
      PUBLIC_FIELDS.map((f) => [f, values[f]]).filter(([, v]) => v),
    );
    savePublic(publicOnly);
  };

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  return (
    <div className="">
      <div className=" mx-auto">
        <EcommerceTrackingForm initialValues={initialValues} onFinish={handleSave} saving={savingAdmin || savingPublic} />
      </div>
    </div>
  );
}
