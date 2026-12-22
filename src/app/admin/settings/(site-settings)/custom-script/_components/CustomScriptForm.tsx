/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect } from "react";
import { Form, Button } from "antd";
import { ScriptEditorField } from "./ScriptEditorField";

interface CustomScriptFormProps {
  initialValues: {
    headerScript?: string;
    bodyScript?: string;
    footerScript?: string;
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

  useEffect(() => {
    form.setFieldsValue(initialValues);
  }, [initialValues, form]);

  return (
    <div className="admin-card rounded-xl border border-primary overflow-hidden">
      {/* Subtle Info Banner */}
      <div className="flex items-start gap-3 px-6 py-4 bg-secondary">
        <span className="text-background text-base leading-none mt-0.5 select-none">
          ⓘ
        </span>
        <div className="text-xs text-background/70 leading-relaxed">
          <span className="font-semibold ">
            Do not include
          </span>{" "}
          <code className="px-1.5 py-0.5 rounded text-background font-mono text-[11px]">
            &lt;script&gt;
          </code>{" "}
          tags inside the editors. Only paste the JavaScript code itself—invalid
          scripts may affect storefront performance or tracking.
        </div>
      </div>

      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={onFinish}
        className="p-6 space-y-8"
      >
        <ScriptEditorField
          name="headerScript"
          label="Header Custom Script"
          description="Injected inside the <head> section (e.g., Google Analytics, Meta Pixel head code)."
          locationBadge="Inside <head>"
          placeholder="// Example: Google Analytics or Meta Pixel initialization code..."
        />

        <div className="border-t border-border-subtle/70" />

        <ScriptEditorField
          name="bodyScript"
          label="Body Custom Script"
          description="Injected right after the opening <body> tag (e.g., GTM body trackers, heatmaps)."
          locationBadge="After <body>"
          placeholder="// Example: Body-level tracking or custom event listeners..."
        />

        <div className="border-t border-border-subtle/70" />

        <ScriptEditorField
          name="footerScript"
          label="Footer Custom Script"
          description="Injected right before the closing </body> tag (e.g., live chat widgets, support scripts)."
          locationBadge="Before </body>"
          placeholder="// Example: Tawk.to, Crisp, or Messenger chat widget code..."
        />

        {/* Sticky/Clean Action Bar */}
        <div className="flex items-center justify-between pt-5 border-t border-border-subtle">
          <p className="text-xs text-text-muted hidden sm:block">
            Changes take effect immediately on the live storefront after saving.
          </p>

          <div className="flex items-center gap-3 ml-auto">
            <Button
              htmlType="button"
              onClick={() => form.resetFields()}
              disabled={isSaving}
              className="h-10 px-5 rounded-lg font-medium border-border-subtle"
            >
              Reset
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={isSaving}
              className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold shadow-sm"
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Form>
    </div>
  );
}
