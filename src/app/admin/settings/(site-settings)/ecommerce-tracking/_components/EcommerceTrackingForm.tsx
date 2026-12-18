/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Button } from "antd";

interface EcommerceTrackingFormProps {
  initialValues: {
    metaPixelId: string;
    fbAccessToken: string;
    fbTestEventCode: string;
    gtmId: string;
    ga4MeasurementId: string;
    ga4ApiSecret: string;
    tiktokPixelId: string;
    linkedinId: string;
    youtubeChannelId: string;
    fbEventName: string;
    fbActionSource: string;
    fbEventSource: string;
    fbLeadEventSource: string;
  };
  onFinish: (values: any) => void;
  saving?: boolean;
}

export default function EcommerceTrackingForm({
  initialValues,
  onFinish,
  saving = false,
}: EcommerceTrackingFormProps) {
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
        {/* Facebook & Conversions API Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Facebook & Conversions API (CAPI)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item
              name="metaPixelId"
              label="Meta Pixel ID"
              extra="Also used for Instagram — Meta/Facebook and Instagram share the same Pixel, so no separate Instagram Pixel ID is needed."
              rules={[
                { required: true, message: "Please enter Meta Pixel ID" },
              ]}
            >
              <Input
                placeholder="e.g. 123456789012345"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="fbTestEventCode"
              label="Facebook Test Event Code (Optional)"
            >
              <Input
                placeholder="e.g. TEST12345"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="fbAccessToken"
            label="Facebook Conversion API Access Token"
            rules={[
              { required: true, message: "Please enter FB Access Token" },
            ]}
            className="mt-2"
          >
            <Input.TextArea
              placeholder="Paste your long-lived Meta CAPI access token here..."
              rows={3}
              className="rounded-lg font-mono text-xs"
            />
          </Form.Item>
        </div>

        {/* Google Tracking Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Google Tracking (GTM & GA4)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item
              name="gtmId"
              label="Google Tag Manager (GTM) ID"
              rules={[{ required: true, message: "Please enter GTM ID" }]}
            >
              <Input
                placeholder="e.g. GTM-XXXXXXX"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="ga4MeasurementId"
              label="GA4 Measurement ID (Optional)"
            >
              <Input
                placeholder="e.g. G-XXXXXXXXXX"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="ga4ApiSecret"
            label="GA4 Measurement Protocol API Secret"
            rules={[{ required: true, message: "Please enter GA4 API Secret" }]}
            className="mt-2"
          >
            <Input
              placeholder="Enter GA4 API secret key..."
              className="py-2 rounded-lg font-mono"
            />
          </Form.Item>
        </div>

        {/* Other Platform Pixels Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Other Social & Advertising Pixels
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Form.Item name="tiktokPixelId" label="TikTok Pixel ID (Optional)">
              <Input
                placeholder="e.g. CXXXXXXXXXXXXXXX"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="linkedinId"
              label="LinkedIn Insight Tag ID (Optional)"
            >
              <Input
                placeholder="e.g. 1234567"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="youtubeChannelId"
              label="YouTube Channel ID (Optional)"
            >
              <Input
                placeholder="e.g. UCXXXXXXXXXXXXXX"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>
          </div>
        </div>

        {/* Facebook/Meta Server-Side Event Payload Template */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-1 pb-2 border-b border-border-subtle">
            Facebook/Meta Server-Side Event Template
          </h3>
          <p className="text-xs text-text-secondary/70 mb-4">
            Static defaults used when building Conversions API events (e.g.
            for a Lead event). Actual customer data (email, phone, lead ID)
            is filled in per-event at send time — never stored here.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item name="fbEventName" label="Event Name (Optional)">
              <Input
                placeholder="e.g. Lead"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item name="fbActionSource" label="Action Source (Optional)">
              <Input
                placeholder="e.g. system_generated"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="fbEventSource"
              label="Custom Data: Event Source (Optional)"
            >
              <Input
                placeholder="e.g. crm"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="fbLeadEventSource"
              label="Custom Data: Lead Event Source (Optional)"
            >
              <Input
                placeholder="e.g. Your CRM"
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>
          </div>
        </div>

        {/* Action Button */}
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
