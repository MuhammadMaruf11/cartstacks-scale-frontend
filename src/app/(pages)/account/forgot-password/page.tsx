"use client";

import { useState } from "react";
import Link from "next/link";
import { Form, Input, Button } from "antd";
import { MdMail, MdArrowBack } from "react-icons/md";
import { useForgotPassword } from "@/hooks/useAccountAuth";

export default function ForgotPasswordPage() {
  const [form] = Form.useForm();
  const [submitted, setSubmitted] = useState(false);
  const { mutate: forgotPassword, isPending } = useForgotPassword();

  const handleFinish = (values: { email: string }) => {
    forgotPassword(values, { onSuccess: () => setSubmitted(true) });
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-surface-bg px-3 py-10 sm:px-4 sm:py-14">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-border-subtle bg-white p-5 shadow-xs sm:p-8">
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-surface-bg text-primary rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl border border-border-subtle">
            <MdMail />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Forgot Password
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Enter your email and we&apos;ll send you a link to reset your password
          </p>
        </div>

        {submitted ? (
          <div className="text-center py-4">
            <p className="text-sm text-slate-600">
              If an account exists for that email, a password reset link has been sent.
              Please check your inbox.
            </p>
          </div>
        ) : (
          <Form form={form} layout="vertical" onFinish={handleFinish}>
            <Form.Item
              name="email"
              label={
                <span className="text-xs font-semibold text-slate-700">
                  Email Address
                </span>
              }
              rules={[
                { required: true, type: "email", message: "Please enter a valid email" },
              ]}
            >
              <Input
                prefix={<MdMail className="text-slate-400 mr-1" />}
                placeholder="you@example.com"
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
              className="bg-primary! hover:bg-black! rounded-xl! h-11! text-sm font-semibold mt-2"
            >
              Send Reset Link
            </Button>
          </Form>
        )}

        <div className="mt-8 pt-6 border-t border-border-subtle text-center">
          <Link
            href="/account/login"
            className="inline-flex items-center gap-1 text-xs sm:text-sm text-slate-500 hover:text-primary font-semibold"
          >
            <MdArrowBack />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
