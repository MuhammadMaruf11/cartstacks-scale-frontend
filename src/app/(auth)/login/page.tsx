"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Spin } from "antd";
import LoginComp from "./_components";
import { useAdminSession } from "@/hooks/useAdminSession";
import { safeAuthCallbackUrl } from "@/lib/safeRedirect";

export default function LoginPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const router = useRouter();
  const session = useAdminSession();

  useEffect(() => {
    const sessionReason = new URLSearchParams(window.location.search).get("session");
    setSessionMessage(sessionReason === "expired"
      ? "Your session expired. Sign in again to continue."
      : sessionReason === "invalid"
        ? "Your session could not be verified. Sign in again to continue."
        : null);
    if (!session.isLoggedIn) return;
    const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
    router.replace(safeAuthCallbackUrl(callbackUrl, "admin"));
  }, [router, session.isLoggedIn]);

  if (session.isLoggedIn) {
    return <div className="flex min-h-screen items-center justify-center" role="status"><Spin size="large" /><span className="sr-only">Opening admin dashboard</span></div>;
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Background Image */}
      <Image
        src="/images/bg/login-bg.avif"
        alt="Login background"
        fill
        priority
        className={`object-cover -z-20 transition-all duration-700 ease-in-out ${
          isLoggedIn ? "grayscale-0 scale-105" : "grayscale"
        }`}
      />

      {/* Dark Overlay for Better Readability */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] -z-10" />

      {/* Login Card Wrapper */}
      <div className="max-w-md w-full space-y-8 relative z-10">
        {sessionMessage && (
          <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {sessionMessage}
          </div>
        )}
        <LoginComp onLoginSuccess={() => setIsLoggedIn(true)} />
      </div>
    </div>
  );
}
