"use client";

import { useState } from "react";
import { Modal, Form, Input } from "antd";
import { useCreateAccount } from "@/hooks/useAccounts";

export default function CreateAccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mutate: createAccount, isPending } = useCreateAccount();
  const [form] = Form.useForm();

  function handleOk() {
    form.validateFields().then((values) => {
      createAccount(values, {
        onSuccess: () => {
          form.resetFields();
          onClose();
        },
      });
    });
  }

  return (
    <Modal
      open={open}
      title="Create staff/admin account"
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={isPending}
      okText="Create"
      destroyOnHidden
    >
      <Form form={form} layout="vertical" className="mt-2">
        <Form.Item name="name" label="Name" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
          <Input />
        </Form.Item>
        <Form.Item
          name="password"
          label="Temporary password"
          rules={[{ required: true, min: 8 }]}
        >
          <Input.Password />
        </Form.Item>
        <p className="text-xs text-text-muted -mt-2">
          Assign a specific role from the Accounts table after creating this account.
        </p>
      </Form>
    </Modal>
  );
}
