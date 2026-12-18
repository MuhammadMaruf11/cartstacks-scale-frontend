/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Button } from "antd";

interface SocialMediaLinkFormProps {
  initialValues: Record<string, string>;
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

export default function SocialMediaLinkForm({
  initialValues,
  onFinish,
  isSaving,
}: SocialMediaLinkFormProps) {
  const [form] = Form.useForm();

  const socialFields = [
    { name: "facebook", label: "Facebook URL" },
    { name: "youtube", label: "YouTube URL" },
    { name: "tiktok", label: "TikTok URL" },
    { name: "instagram", label: "Instagram URL" },
    { name: "twitter", label: "X (Twitter) URL" },
    { name: "reddit", label: "Reddit URL" },
    { name: "pinterest", label: "Pinterest URL" },
    { name: "discord", label: "Discord URL" },
    { name: "snapchat", label: "Snapchat URL" },
    { name: "linkedin", label: "LinkedIn URL" },
    { name: "whatsapp", label: "WhatsApp Link / Number" },
    { name: "telegram", label: "Telegram URL" },
    { name: "threads", label: "Threads URL" },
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {socialFields.map((field) => (
            <Form.Item key={field.name} name={field.name} label={field.label}>
              <Input
                placeholder={`Enter ${field.label.toLowerCase()}...`}
                className="py-2 rounded-lg"
              />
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
