/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect } from "react";
import { Form, Input, Button, Switch } from "antd";
import { useRouter } from "next/navigation";
import { useCreateContactAddress, useUpdateContactAddress } from "@/hooks/useContactAdmin";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  addressId?: string;
}

// Note: the schema stores label/address/phone/email/isPrimary for a contact
// address — the previous mock form's type/social-links/sort-order fields
// aren't backed by any model, so this was rebuilt around the real fields.
export default function ContactAddressForm({ initialValues, isEditMode = false, addressId }: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createAddress, isPending: isCreating } = useCreateContactAddress();
  const { mutate: updateAddress, isPending: isUpdating } = useUpdateContactAddress();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    } else {
      form.setFieldsValue({ isPrimary: false });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    if (isEditMode && addressId) {
      updateAddress({ id: addressId, data: values }, { onSuccess: () => router.push("/admin/settings/contact-address") });
    } else {
      createAddress(values, { onSuccess: () => router.push("/admin/settings/contact-address") });
    }
  };

  return (
    <div className="admin-card mx-auto">

      <Form form={form} layout="vertical" onFinish={handleFinish} className="space-y-4">
        <Form.Item label="Label" name="label" rules={[{ required: true, message: "Please enter a label" }]}>
          <Input placeholder="e.g. Head Office" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item label="Address" name="address" rules={[{ required: true, message: "Please enter the address" }]}>
          <Input.TextArea rows={3} placeholder="Full address..." />
        </Form.Item>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item label="Phone" name="phone">
            <Input placeholder="01XXXXXXXXX" className="py-2 rounded-lg" />
          </Form.Item>
          <Form.Item label="Email" name="email">
            <Input placeholder="contact@example.com" className="py-2 rounded-lg" />
          </Form.Item>
        </div>

        <Form.Item label="Set as Primary Address" name="isPrimary" valuePropName="checked">
          <Switch />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating}
            className="bg-primary hover:bg-primary/90"
          >
            {isEditMode ? "Update" : "Save"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
