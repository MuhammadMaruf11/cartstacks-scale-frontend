"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Form, Input, Button, Spin } from "antd";
import { MdPerson, MdMail, MdPhone, MdLock, MdPersonAdd } from "react-icons/md";
import { useAccountRegister } from "@/hooks/useAccountAuth";

function CustomerRegisterForm() {
  const [form] = Form.useForm();
  const { mutate: register, isPending } = useAccountRegister();

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border-subtle bg-white p-5 shadow-xs sm:p-8">
      <div className="text-center mb-8">
        <div className="w-12 h-12 bg-surface-bg text-primary rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl border border-border-subtle">
          <MdPersonAdd />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Create Account
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Sign up to track orders and check out faster
        </p>
      </div>

      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => register(values)}
      >
        <Form.Item
          name="name"
          label={
            <span className="text-xs font-semibold text-slate-700">
              Full Name
            </span>
          }
          rules={[
            { required: true, min: 2, message: "Please enter your full name" },
          ]}
        >
          <Input
            prefix={<MdPerson className="text-slate-400 mr-1" />}
            placeholder="Your name"
            size="large"
            className="rounded-xl!"
          />
        </Form.Item>

        <Form.Item
          name="email"
          label={
            <span className="text-xs font-semibold text-slate-700">
              Email Address
            </span>
          }
          rules={[
            {
              required: true,
              type: "email",
              message: "Please enter a valid email address",
            },
          ]}
        >
          <Input
            prefix={<MdMail className="text-slate-400 mr-1" />}
            placeholder="you@example.com"
            size="large"
            className="rounded-xl!"
          />
        </Form.Item>

        <Form.Item
          name="phone"
          label={
            <span className="text-xs font-semibold text-slate-700">
              Phone (optional)
            </span>
          }
        >
          <Input
            prefix={<MdPhone className="text-slate-400 mr-1" />}
            placeholder="01XXXXXXXXX"
            size="large"
            className="rounded-xl!"
          />
        </Form.Item>

        <Form.Item
          name="password"
          label={
            <span className="text-xs font-semibold text-slate-700">
              Password
            </span>
          }
          rules={[
            {
              required: true,
              min: 6,
              message: "Password must be at least 6 characters",
            },
          ]}
        >
          <Input.Password
            prefix={<MdLock className="text-slate-400 mr-1" />}
            placeholder="At least 6 characters"
            size="large"
            className="rounded-xl!"
          />
        </Form.Item>

        <Button
          type="primary"
          htmlType="submit"
          loading={isPending}
          block
          size="large"
          icon={<MdPersonAdd size={18} />}
          className="bg-primary! hover:bg-black! rounded-xl! h-11! text-sm font-semibold mt-2"
        >
          Create Account
        </Button>
      </Form>

      <div className="mt-8 pt-6 border-t border-border-subtle text-center">
        <p className="text-xs sm:text-sm text-slate-500">
          Already have an account?{" "}
          <Link
            href="/account/login"
            className="text-primary font-semibold hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function CustomerRegisterPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-surface-bg px-3 py-10 sm:px-4 sm:py-14">
      <Suspense
        fallback={
          <div className="py-12 text-center">
            <Spin size="large" />
          </div>
        }
      >
        <CustomerRegisterForm />
      </Suspense>
    </div>
  );
}
