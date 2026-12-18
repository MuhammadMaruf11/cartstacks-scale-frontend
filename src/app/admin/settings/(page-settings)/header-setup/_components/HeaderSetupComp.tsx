/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React from "react";
import { Form, Input, Button, Switch, Skeleton } from "antd";
import { SaveOutlined, SettingOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useSiteSetting, useSaveSiteSetting } from "@/hooks/useSettings";

const SETTING_KEY = "header_setup";

const DEFAULTS = {
  searchPlaceholder: "Search products...",
  supportPhoneLabel: "Call Us",
  supportPhoneNumber: "",
  showSearchBar: true,
};

const HeaderSetupComp: React.FC = () => {
  const { data: savedSetting, isLoading } = useSiteSetting(SETTING_KEY);
  const { mutate: persist, isPending } = useSaveSiteSetting(SETTING_KEY);

  const [generalForm] = Form.useForm();

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  // Computed once, after loading finishes, and handed to antd's Form as
  // `initialValues` — antd only reads that prop on first mount, so the
  // previous implementation (rendering the Form immediately with hardcoded
  // defaults, then trying to update it later via React state) never
  // actually refreshed the visible field values once the real saved
  // settings arrived. That meant editing one field and saving would
  // silently resubmit the *hardcoded defaults* for every other field,
  // overwriting whatever had actually been saved before. Gating the render
  // behind `isLoading` (matching BasicInformationForm/BasicInformationComp)
  // guarantees the Form only ever mounts once the real values are known.
  const config = savedSetting?.data?.value ?? savedSetting?.value ?? DEFAULTS;

  const handleSaveGeneralSettings = (values: any) => {
    persist(values);
  };

  return (
    <div className="space-y-6">
      <div className="admin-card">
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-border-subtle">
          <SettingOutlined className="text-lg text-tertiary" />
          <h2 className="admin-section-title">
            General Header Settings
          </h2>
        </div>

        <Form
          form={generalForm}
          layout="vertical"
          initialValues={config}
          onFinish={handleSaveGeneralSettings}
          className="space-y-4"
        >
          <div className="md:col-span-2 bg-primary/5 border border-primary/20 text-primary text-sm rounded-lg px-4 py-3">
            The header logo is managed in{" "}
            <Link
              href="/admin/settings/basic-information"
              className="font-semibold underline"
            >
              Basic Information
            </Link>
            , which also controls the footer logo, favicon, and site name.
            Navigation items are dynamically managed through categories.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item label="Search Bar Placeholder" name="searchPlaceholder">
              <Input />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item
              label="Call Label"
              name="supportPhoneLabel"
              rules={[{ required: true }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              label="Support Phone Number"
              name="supportPhoneNumber"
              rules={[{ required: true }]}
            >
              <Input />
            </Form.Item>
          </div>

          <Form.Item
            label="Show Search Bar"
            name="showSearchBar"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={isPending}
            className="bg-primary hover:bg-primary/90"
          >
            Save General Settings
          </Button>
        </Form>
      </div>
    </div>
  );
};

export default HeaderSetupComp;
