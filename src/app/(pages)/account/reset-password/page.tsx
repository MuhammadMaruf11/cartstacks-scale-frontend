"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Form, Input, Button, Spin } from "antd";
import { MdLock, MdArrowBack } from "react-icons/md";
import { useResetPassword } from "@/hooks/useAccountAuth";

function ResetPasswordForm() {
  const [form] = Form.useForm();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const { mutate: resetPassword, isPending } = useResetPassword();

  const handleFinish = (values: { newPassword: string }) => {
    resetPassword({ token, newPassword: values.newPassword });
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border-subtle bg-white p-5 shadow-xs sm:p-8">
      <div className="text-center mb-8">
        <div className="w-12 h-12 bg-surface-bg text-primary rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl border border-border-subtle">
          <MdLock />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Reset Password
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Enter a new password for your account
        </p>
      </div>

      {!token ? (
        <p className="text-sm text-center text-red-500">
          This reset link is missing its token. Please use the link from your email,
          or request a new one.
        </p>
      ) : (
        <Form form={form} layout="vertical" onFinish={handleFinish}>
          <Form.Item
            name="newPassword"
            label={
              <span className="text-xs font-semibold text-slate-700">New Password</span>
            }
            rules={[
              { required: true, message: "Please enter a new password" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password
              prefix={<MdLock className="text-slate-400 mr-1" />}
              placeholder="••••••••"
              size="large"
              className="rounded-xl!"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label={
              <span className="text-xs font-semibold text-slate-700">
                Confirm Password
              </span>
            }
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Please confirm your new password" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Passwords do not match"));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<MdLock className="text-slate-400 mr-1" />}
              placeholder="••••••••"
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
            Reset Password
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
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-surface-bg px-3 py-10 sm:px-4 sm:py-14">
      <Suspense
        fallback={
          <div className="py-12 text-center">
            <Spin size="large" />
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
