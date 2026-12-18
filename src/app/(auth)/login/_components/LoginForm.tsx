"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, LoginFormData } from "./LoginForm.schema";
import { useLogin } from "../_hooks/useLogin";
import { Form, Input, Button } from "antd";
import { MdMail, MdLock, MdLogin } from "react-icons/md";

interface LoginFormProps {
  onLoginSuccess?: () => void;
}

export default function LoginForm({ onLoginSuccess }: LoginFormProps) {
  const { mutate: loginMutation, isPending } = useLogin();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "admin@example.com",
      password: "Admin123@",
    },
  });

  const onSubmit = (data: LoginFormData) => {
    loginMutation(data, {
      onSuccess: () => {
        // লগইন সফল হলে ব্যাকগ্রাউন্ড রঙিন হবে
        if (onLoginSuccess) {
          onLoginSuccess();
        }
      },
    });
  };

  return (
    <div className="w-full max-w-md mx-auto bg-white p-6 sm:p-8 rounded-3xl shadow-xs border border-gray-100">
      <div className="text-center mb-8">
        <div className="w-12 h-12 bg-gray-50 text-primary rounded-2xl flex items-center justify-center mx-auto mb-3 text-2xl border border-gray-100">
          <MdLock />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
          Welcome Back
        </h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">
          Please enter your credentials to access the panel
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Email Field */}
        <Controller
          name="email"
          control={control}
          render={({ field }) => (
            <Form.Item
              label={
                <span className="text-xs font-semibold text-gray-700">
                  Email Address
                </span>
              }
              layout="vertical"
              validateStatus={errors.email ? "error" : ""}
              help={errors.email?.message}
              className="mb-3"
            >
              <Input
                {...field}
                type="email"
                placeholder="admin@example.com"
                prefix={<MdMail className="text-gray-400 mr-1" />}
                size="large"
                className="rounded-xl!"
              />
            </Form.Item>
          )}
        />

        {/* Password Field */}
        <Controller
          name="password"
          control={control}
          render={({ field }) => (
            <Form.Item
              label={
                <div className="w-full flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-700">
                    Password
                  </span>
                  <a
                    href="#"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </a>
                </div>
              }
              layout="vertical"
              validateStatus={errors.password ? "error" : ""}
              help={errors.password?.message}
              className="mb-5"
            >
              <Input.Password
                {...field}
                placeholder="••••••••"
                prefix={<MdLock className="text-gray-400 mr-1" />}
                size="large"
                className="rounded-xl!"
              />
            </Form.Item>
          )}
        />

        {/* Submit Button */}
        <Button
          type="primary"
          htmlType="submit"
          loading={isPending}
          block
          size="large"
          icon={<MdLogin size={18} />}
          className="bg-primary! hover:bg-black! rounded-xl! h-11! text-sm font-semibold mt-2"
        >
          {isPending ? "Signing in..." : "Sign In"}
        </Button>
      </form>
    </div>
  );
}
