/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Button } from "antd";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";
import type { ImageSpecKey } from "@/lib/imageSpecs";

interface BasicInformationFormProps {
  initialValues: any;
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

// One reusable Cloudinary-backed image upload field — replaces the old raw
// "paste a URL" text inputs for header/footer logo and favicon. Uses the
// same shared /media/upload endpoint (backed by the same CloudinaryService)
// that the Products/Size-Chart uploads use, rather than a new upload path.
export function LogoUploadField({
  fieldName,
  label,
  folder,
  spec,
}: {
  fieldName: string;
  label: string;
  folder: string;
  form?: any; // kept for call-site compatibility
  spec?: ImageSpecKey;
}) {
  return (
    <Form.Item name={fieldName} label={label} className="!mb-0">
      <ImageUploadField folder={folder} label={label} spec={spec ?? "generic"} contain emptyValue="" />
    </Form.Item>
  );
}

export default function BasicInformationForm({
  initialValues,
  onFinish,
  isSaving,
}: BasicInformationFormProps) {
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
        {/* General Details Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Basic Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item
              name="siteName"
              label="Website Name"
              rules={[{ required: true, message: "Please enter website name" }]}
            >
              <Input placeholder="e.g. CartStacks Scale" className="py-2 rounded-lg" />
            </Form.Item>

            <Form.Item
              name="tradeLicenseNo"
              label="Trade License No"
              rules={[
                { required: true, message: "Please enter trade license" },
              ]}
            >
              <Input
                placeholder="e.g. TRAD/DNCC/..."
                className="py-2 rounded-lg font-mono"
              />
            </Form.Item>

            <Form.Item
              name="phone"
              label="Contact Phone"
              rules={[{ required: true, message: "Please enter phone number" }]}
            >
              <Input placeholder="+880..." className="py-2 rounded-lg" />
            </Form.Item>

            <Form.Item
              name="supportEmail"
              label="Support Email"
              rules={[
                {
                  required: true,
                  type: "email",
                  message: "Enter a valid email",
                },
              ]}
            >
              <Input
                placeholder="support@domain.com"
                className="py-2 rounded-lg"
              />
            </Form.Item>
          </div>

          <Form.Item name="address" label="Office Address" className="mt-4">
            <Input.TextArea
              placeholder="Enter full address..."
              rows={2}
              className="rounded-lg"
            />
          </Form.Item>

          <Form.Item
            name="shortBio"
            label="Short Description / Bio"
            className="mt-4"
          >
            <Input.TextArea
              placeholder="Brief introduction about your business..."
              rows={2}
              className="rounded-lg"
            />
          </Form.Item>
        </div>

        {/* Branding & Logos Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Branding & Assets
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <LogoUploadField
              fieldName="headerLogo"
              spec="headerLogo"
              label="Header Logo"
              folder="branding/header-logo"
              form={form}
            />
            <LogoUploadField
              fieldName="footerLogo"
              spec="footerLogo"
              label="Footer Logo"
              folder="branding/footer-logo"
              form={form}
            />
            <LogoUploadField
              fieldName="favicon"
              spec="favicon"
              label="Favicon"
              folder="branding/favicon"
              form={form}
            />
          </div>
        </div>

        {/* Links & Integrations Section */}
        <div>
          <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">
            Links & Maps Integration
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Form.Item name="websiteLink" label="Website URL">
              <Input
                placeholder="https://yourdomain.com"
                className="py-2 rounded-lg"
              />
            </Form.Item>

            <Form.Item name="playStoreLink" label="Play Store App Link">
              <Input
                placeholder="https://play.google.com/..."
                className="py-2 rounded-lg"
              />
            </Form.Item>

            <Form.Item name="appStoreLink" label="iOS App Store Link">
              <Input
                placeholder="https://apps.apple.com/..."
                className="py-2 rounded-lg"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="googleMapEmbed"
            label="Google Map Embed Code (Iframe / Link)"
            className="mt-4"
          >
            <Input.TextArea
              placeholder="Paste iframe or map link here..."
              rows={3}
              className="rounded-lg font-mono text-xs"
            />
          </Form.Item>
        </div>

        {/* Action Button */}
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
