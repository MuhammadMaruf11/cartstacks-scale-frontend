/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Button, Form, Input, Switch } from "antd";
import { LogoUploadField } from "../../basic-information/_components/BasicInformationForm";
import { INVOICE_BUSINESS_LIMITS, buildInvoiceBusinessPayload } from "@/lib/invoiceBusiness";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div>
    <h3 className="text-base font-semibold text-text-secondary mb-4 pb-2 border-b border-border-subtle">{title}</h3>
    {children}
  </div>
);

export default function InvoiceBusinessForm({
  initialValues,
  onFinish,
  isSaving,
}: {
  initialValues: any;
  onFinish: (values: Record<string, unknown>) => void;
  isSaving?: boolean;
}) {
  const [form] = Form.useForm();
  const L = INVOICE_BUSINESS_LIMITS;

  return (
    <div className="admin-card">
      <Form
        form={form}
        layout="vertical"
        initialValues={{ showLogo: true, ...initialValues }}
        onFinish={(v) => onFinish(buildInvoiceBusinessPayload(v))}
        className="space-y-6"
      >
        <p className="text-sm text-text-secondary/80">
          Every field is optional. A field left empty falls back to the server&apos;s <code>INVOICE_SELLER_*</code> settings, then to
          Basic Information; nothing is ever invented. Bengali and English text are both supported.
        </p>

        <Section title="Business">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item name="businessName" label="Business / store name" rules={[{ max: L.name }]}>
              <Input placeholder="e.g. CartStacks Scale" maxLength={L.name + 1} />
            </Form.Item>
            <Form.Item name="legalName" label="Registered (legal) name" rules={[{ max: L.legalName }]}>
              <Input placeholder="Enter the registered legal name" maxLength={L.legalName + 1} />
            </Form.Item>
          </div>
          <Form.Item
            name="address"
            label="Address"
            extra={`One line per row, up to ${L.addressLines} lines. Long addresses wrap on the invoice.`}
            rules={[{ max: L.address }]}
          >
            <Input.TextArea rows={4} placeholder={"House 12, Road 5, Block C\nBashundhara R/A, Dhaka 1229"} />
          </Form.Item>
        </Section>

        <Section title="Logo">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <LogoUploadField fieldName="logoUrl" label="Invoice logo" folder="branding/invoice-logo" form={form} />
            <Form.Item name="showLogo" label="Print the logo" valuePropName="checked" extra="PNG or JPEG print best. The logo is scaled to fit, never stretched.">
              <Switch />
            </Form.Item>
          </div>
        </Section>

        <Section title="Contact">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Form.Item name="phone" label="Phone" rules={[{ pattern: /^[+()\d][\d\s().+/,-]{3,38}$/, message: "Enter a valid phone number" }]}>
              <Input placeholder="+880 1XXX-XXXXXX" />
            </Form.Item>
            <Form.Item name="email" label="Email" rules={[{ type: "email", message: "Enter a valid email" }]}>
              <Input placeholder="accounts@domain.com" />
            </Form.Item>
            <Form.Item name="website" label="Website" rules={[{ max: L.website }]}>
              <Input placeholder="www.domain.com" />
            </Form.Item>
          </div>
        </Section>

        <Section title="Registration & tax">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                ["bin", "BIN (VAT)", "e.g. 0012345678901"],
                ["tin", "TIN", "e.g. 123456789012"],
                ["tradeLicenseNo", "Trade license no", "e.g. TRAD/DNCC/012345/2024"],
              ] as const
            ).map(([name, label, ph]) => (
              <Form.Item
                key={name}
                name={name}
                label={label}
                rules={[{ pattern: /^[A-Za-z0-9][A-Za-z0-9 ./_-]{0,39}$/, message: "Letters, digits, space and . / _ - only (max 40)" }]}
              >
                <Input placeholder={ph} className="font-mono" />
              </Form.Item>
            ))}
          </div>
          <p className="text-xs text-text-secondary/70">Printed exactly as entered. These numbers are shown on every invoice, including ones issued earlier.</p>
        </Section>

        <Section title="Footer">
          <Form.Item name="footerNote" label="Footer note" rules={[{ max: L.footerNote }]}>
            <Input.TextArea rows={2} placeholder="e.g. Thank you for shopping with us." maxLength={L.footerNote + 1} />
          </Form.Item>
        </Section>

        <div className="flex justify-end">
          <Button type="primary" htmlType="submit" loading={isSaving} className="bg-primary">
            Save invoice identity
          </Button>
        </div>
      </Form>
    </div>
  );
}
