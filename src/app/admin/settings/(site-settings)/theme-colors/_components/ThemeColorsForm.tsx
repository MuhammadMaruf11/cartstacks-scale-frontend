/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Button } from "antd";

interface ThemeColorsFormProps {
  initialValues: Record<string, string>;
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

export default function ThemeColorsForm({
  initialValues,
  onFinish,
  isSaving,
}: ThemeColorsFormProps) {
  const [form] = Form.useForm();

  const colorFields = [
    {
      name: "primaryColor",
      label: "Primary Color (Mandatory)",
      required: true,
    },
    {
      name: "secondaryColor",
      label: "Secondary Color (Mandatory)",
      required: true,
    },
    { name: "accentColor", label: "Accent / Highlight Color", required: false },
    {
      name: "backgroundColor",
      label: "Base Background Color",
      required: false,
    },
    { name: "textColor", label: "Main Text Color", required: false },
    {
      name: "successColor",
      label: "Success / Positive Color",
      required: false,
    },
    { name: "dangerColor", label: "Danger / Alert Color", required: false },
  ];

  return (
    <div className="admin-card">
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={onFinish}
        className="space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {colorFields.map((field) => (
            <Form.Item
              key={field.name}
              name={field.name}
              label={
                <span className="font-semibold text-text-secondary">
                  {field.label}
                </span>
              }
              rules={
                field.required
                  ? [{ required: true, message: `Please enter ${field.label}` }]
                  : []
              }
            >
              <div className="flex items-center gap-3">
                {/* Color Picker Input */}
                <Form.Item name={field.name} noStyle>
                  <input
                    type="color"
                    className="w-12 h-10 p-1 bg-white border border-border-subtle rounded-lg cursor-pointer"
                  />
                </Form.Item>
                {/* Hex Code Text Input */}
                <Form.Item name={field.name} noStyle>
                  <Input
                    placeholder="#000000"
                    className="py-2 rounded-lg font-mono uppercase"
                  />
                </Form.Item>
              </div>
            </Form.Item>
          ))}
        </div>

        <div className="flex justify-end pt-4 border-t border-border-subtle">
          <Button
            type="primary"
            htmlType="submit"
            loading={isSaving}
            className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold"
          >
            Save Changes
          </Button>
        </div>
      </Form>
    </div>
  );
}
