/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Select, Input, InputNumber, Button } from "antd";

interface DuplicateOrderBlockFormProps {
  initialValues: {
    blockByPhone: "yes" | "no";
    blockByIp: "yes" | "no";
    maxDuplicateAllowed: number;
    blockDuration: string;
    blockMessage: string;
  };
  onFinish: (values: any) => void;
  saving?: boolean;
}

export default function DuplicateOrderBlockForm({
  initialValues,
  onFinish,
  saving = false,
}: DuplicateOrderBlockFormProps) {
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Form.Item
            name="blockByPhone"
            label={
              <span className="font-semibold text-text-secondary">
                Block Duplicate Order By Phone
              </span>
            }
            rules={[{ required: true, message: "Please select option" }]}
          >
            <Select
              className="w-full h-10 rounded-lg"
              options={[
                { value: "yes", label: "Yes (Active)" },
                { value: "no", label: "No (Inactive)" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="blockByIp"
            label={
              <span className="font-semibold text-text-secondary">
                Block Duplicate Order By IP Address
              </span>
            }
            rules={[{ required: true, message: "Please select option" }]}
          >
            <Select
              className="w-full h-10 rounded-lg"
              options={[
                { value: "yes", label: "Yes (Active)" },
                { value: "no", label: "No (Inactive)" },
              ]}
            />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Form.Item
            name="maxDuplicateAllowed"
            label={
              <span className="font-semibold text-text-secondary">
                Max Allowed Orders Before Block
              </span>
            }
            rules={[{ required: true, message: "Please enter limit" }]}
          >
            <InputNumber
              placeholder="e.g. 2"
              className="w-full h-10 rounded-lg flex items-center"
              min={1}
            />
          </Form.Item>

          <Form.Item
            name="blockDuration"
            label={
              <span className="font-semibold text-text-secondary">
                Block Duration (In Hours)
              </span>
            }
            rules={[{ required: true, message: "Please enter duration" }]}
          >
            <Input placeholder="e.g. 24 hours" className="py-2 rounded-lg" />
          </Form.Item>
        </div>

        <Form.Item
          name="blockMessage"
          label={
            <span className="font-semibold text-text-secondary">
              Block Warning / Error Message
            </span>
          }
          rules={[{ required: true, message: "Block message is required" }]}
        >
          <Input.TextArea
            placeholder="Enter the message displayed to users when blocked..."
            rows={3}
            className="rounded-lg"
          />
        </Form.Item>

        <div className="flex justify-end pt-4 border-t border-border-subtle">
          <Button
            type="primary"
            htmlType="submit"
            loading={saving}
            className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold"
          >
            Save Changes
          </Button>
        </div>
      </Form>
    </div>
  );
}
