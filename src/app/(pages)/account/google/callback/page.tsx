"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Spin } from "antd";
import { safeCallbackUrl } from "@/lib/safeRedirect";

function GoogleCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const cookieAuth = params.get("cookieAuth") === "1";
  const returnTo = safeCallbackUrl(params.get("returnTo"));
  const started = useRef(false);
  const [failed, setFailed] = useState(!cookieAuth);

  useEffect(() => {
    if (!cookieAuth || started.current) return;
    started.current = true;
    // The backend already exchanged the one-time ticket and set HttpOnly
    // cookies. Let the destination page load its profile so a redundant request
    // here cannot turn an established session into a failed sign-in.
    window.history.replaceState(null, "", window.location.pathname);
    router.replace(returnTo);
  }, [cookieAuth, returnTo, router]);

  if (failed) {
    return (
      <div className="text-center py-12">
        <p className="text-sm text-slate-600">Google sign-in could not be completed. Please try again.</p>
        <Link href="/account/login" className="text-primary font-semibold hover:underline text-sm">Back to sign in</Link>
      </div>
    );
  }
  return <div className="py-12 text-center"><Spin size="large" /><p className="text-sm text-slate-500 mt-3">Verifying your sign-in…</p></div>;
}

export default function GoogleCallbackPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
      <Suspense fallback={<Spin size="large" />}><GoogleCallback /></Suspense>
    </div>
  );
}
