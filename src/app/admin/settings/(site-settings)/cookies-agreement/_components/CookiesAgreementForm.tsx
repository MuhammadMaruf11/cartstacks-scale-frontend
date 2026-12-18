/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Select, Button } from "antd";
import RichTextEditor from "@/app/admin/_components/common/RichTextEditor";

interface CookiesAgreementFormProps {
  initialValues: {
    status: "yes" | "no";
    agreementText: string;
  };
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

export default function CookiesAgreementForm({
  initialValues,
  onFinish,
  isSaving,
}: CookiesAgreementFormProps) {
  const [form] = Form.useForm();

  return (
    <div className="admin-card">
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={onFinish}
        className="space-y-6"
      >
        <Form.Item
          name="status"
          label={
            <span className="font-semibold text-text-secondary">
              Enable Cookies Agreement Banner
            </span>
          }
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select
            placeholder="Select status"
            className="w-full h-10 rounded-lg"
            options={[
              { value: "yes", label: "Yes (Show Banner)" },
              { value: "no", label: "No (Hide Banner)" },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="agreementText"
          label={
            <span className="font-semibold text-text-secondary">
              Mandatory Agreement Text
            </span>
          }
          rules={[{ required: true, message: "Agreement text is required" }]}
        >
          <RichTextEditor
            placeholder="Write your cookies agreement description here..."
            height={250}
          />
        </Form.Item>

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
