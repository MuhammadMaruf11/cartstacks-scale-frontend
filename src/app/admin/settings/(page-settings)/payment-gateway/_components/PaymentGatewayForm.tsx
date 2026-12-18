/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Select, Button, Switch } from "antd";

interface Props {
  gateway: {
    id: string;
    name: string;
    provider: string;
    status: boolean;
    mode: string;
    charge: string;
    apiKey?: string;
    apiSecret?: string;
  };
  onFinish: (values: any) => void;
  saving?: boolean;
}

export default function PaymentGatewayForm({ gateway, onFinish, saving = false }: Props) {
  const [form] = Form.useForm();

  return (
    <div className="admin-card">
      <div className="flex items-center justify-between pb-4 mb-6 border-b border-border-subtle">
        <div>
          <h2 className="admin-form-title">
            {gateway.name} Configuration
          </h2>
          <p className="text-xs text-text-secondary/70">
            Provide API keys and sandbox/live credentials.
          </p>
        </div>
        <span className="text-xs font-mono bg-surface-muted px-2.5 py-1 rounded-md text-text-secondary/80">
          Provider: {gateway.provider}
        </span>
      </div>

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          name: gateway.name,
          status: gateway.status,
          mode: gateway.mode,
          charge: gateway.charge,
          apiKey: gateway.apiKey ?? "",
          apiSecret: gateway.apiSecret ?? "",
        }}
        onFinish={onFinish}
        className="space-y-4"
      >
        <Form.Item
          name="name"
          label="Display Name"
          rules={[{ required: true }]}
        >
          <Input className="py-2 rounded-lg" />
        </Form.Item>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Form.Item name="mode" label="Environment Mode">
            <Select
              className="h-10"
              options={[
                { value: "Sandbox", label: "Sandbox / Testing" },
                { value: "Live", label: "Live / Production" },
              ]}
            />
          </Form.Item>

          <Form.Item name="charge" label="Gateway Charge (%)">
            <Input className="py-2 rounded-lg" placeholder="e.g. 1.5%" />
          </Form.Item>
        </div>

        <Form.Item name="apiKey" label="API Key / Store ID">
          <Input className="py-2 rounded-lg font-mono text-xs" />
        </Form.Item>

        <Form.Item name="apiSecret" label="API Secret / Password">
          <Input.Password className="py-2 rounded-lg font-mono text-xs" />
        </Form.Item>

        <Form.Item name="status" label="Enable Gateway" valuePropName="checked">
          <Switch />
        </Form.Item>

        <div className="flex justify-end pt-4 border-t border-border-subtle">
          <Button
            type="primary"
            htmlType="submit"
            loading={saving}
            className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold"
          >
            Save Configuration
          </Button>
        </div>
      </Form>
    </div>
  );
}
