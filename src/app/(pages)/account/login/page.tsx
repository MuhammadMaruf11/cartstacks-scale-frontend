"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { Form, Input, Button, Spin } from "antd";
import { MdMail, MdLock, MdLogin } from "react-icons/md";
import { FcGoogle } from "react-icons/fc";
import { useRouter, useSearchParams } from "next/navigation";
import { useAccountLogin, useGoogleLink } from "@/hooks/useAccountAuth";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { googleErrorMessage, googleStartUrl } from "@/lib/googleLogin";
import { safeAuthCallbackUrl } from "@/lib/safeRedirect";
import siteConfig from "@/config/site.config";

function CustomerLoginForm() {
  const [form] = Form.useForm();
  const { mutate: login, isPending } = useAccountLogin();
  const params = useSearchParams();
  const router = useRouter();
  const session = useCustomerSession();
  const googleError = googleErrorMessage(params.get("google_error"));
  const sessionMessage = params.get("session") === "expired"
    ? "Your session expired. Sign in again to continue."
    : params.get("session") === "invalid"
      ? "Your session could not be verified. Sign in again to continue."
      : null;
  // The backend keeps the short-lived Google-link ticket in an HttpOnly cookie.
  const linkRequired = params.get("google_error") === "link_required";
  const { mutate: linkGoogle, isPending: isLinking } = useGoogleLink();

  useEffect(() => {
    if (session.isLoggedIn) {
      router.replace(safeAuthCallbackUrl(params.get("callbackUrl"), "customer"));
    }
  }, [params, router, session.isLoggedIn]);

  if (session.isLoggedIn) {
    return <div className="py-12 text-center" role="status"><Spin size="large" /><p className="mt-3 text-sm text-slate-500">Opening your account…</p></div>;
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border-subtle bg-white p-5 shadow-xs sm:p-8">
      <div className="text-center mb-8">
        <div className="w-12 h-12 bg-surface-bg text-primary rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl border border-border-subtle">
          <MdLock />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Welcome Back
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Sign in to view your orders and manage your account
        </p>
      </div>

      {googleError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {googleError}
        </div>
      )}

      {sessionMessage && (
        <div role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {sessionMessage}
        </div>
      )}

      {linkRequired && (
        <Form
          layout="vertical"
          className="mb-6 rounded-xl border border-border-subtle p-4"
          onFinish={(v) => linkGoogle({ password: v.password })}
        >
          <p className="text-xs text-slate-600 mb-3">
            An account with your Google email already exists. Enter its password
            once to link Google to it.
          </p>
          <Form.Item
            name="password"
            rules={[{ required: true, message: "Please enter your password" }]}
          >
            <Input.Password
              placeholder="Account password"
              size="large"
              className="rounded-xl!"
            />
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            loading={isLinking}
            block
            size="large"
            className="bg-primary! rounded-xl!"
          >
            Link Google and sign in
          </Button>
        </Form>
      )}

      <Form form={form} layout="vertical" onFinish={(values) => login(values)}>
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
              message: "Please enter a valid email",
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
          name="password"
          label={
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Password
              </span>
              <Link
                href="/account/forgot-password"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Forgot Password?
              </Link>
            </div>
          }
          rules={[{ required: true, message: "Please enter your password" }]}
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
          icon={<MdLogin size={18} />}
          className="bg-primary! hover:bg-black! rounded-xl! h-11! text-sm font-semibold mt-2"
        >
          Sign In
        </Button>
      </Form>

      <div className="relative my-5 text-center text-xs text-slate-400">
        <span className="bg-white px-2 relative z-10">or</span>
        <div className="absolute inset-x-0 top-1/2 border-t border-border-subtle" />
      </div>
      <Button
        block
        size="large"
        icon={<FcGoogle size={18} />}
        href={googleStartUrl(
          siteConfig.publicBaseUrl,
          params.get("callbackUrl"),
        )}
        className="rounded-xl! h-11! text-sm font-semibold"
      >
        Continue with Google
      </Button>

      <div className="mt-8 pt-6 border-t border-border-subtle text-center">
        <p className="text-xs sm:text-sm text-slate-500">
          Don&apos;t have an account?{" "}
          <Link
            href="/account/register"
            className="text-primary font-semibold hover:underline"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-surface-bg px-3 py-10 sm:px-4 sm:py-14">
      <Suspense
        fallback={
          <div className="py-12 text-center">
            <Spin size="large" />
          </div>
        }
      >
        <CustomerLoginForm />
      </Suspense>
    </div>
  );
}
