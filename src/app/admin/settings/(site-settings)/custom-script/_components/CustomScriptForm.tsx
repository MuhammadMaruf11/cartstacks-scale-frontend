/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Button } from "antd";
import { ScriptEditorField } from "./ScriptEditorField";

interface CustomScriptFormProps {
  initialValues: {
    headerScript: string;
    bodyScript: string;
    footerScript: string;
  };
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

export default function CustomScriptForm({
  initialValues,
  onFinish,
  isSaving,
}: CustomScriptFormProps) {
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
        <ScriptEditorField
          name="headerScript"
          label="Header Custom Script"
          description="Injected inside the <head> section (e.g., Google Analytics, Meta Pixel head code)."
        />

        <ScriptEditorField
          name="bodyScript"
          label="Body Custom Script (Extra Tracking)"
          description="Injected right after the opening <body> tag (e.g., GTM noscript or body trackers)."
        />

        <ScriptEditorField
          name="footerScript"
          label="Footer Custom Script"
          description="Injected right before the closing </body> tag (e.g., Live chat widgets, customer support scripts)."
        />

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
