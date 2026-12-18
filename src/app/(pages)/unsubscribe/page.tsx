import type { Metadata } from "next";
import { Suspense } from "react";
import UnsubscribeClient from "./_components/UnsubscribeClient";

// The URL carries a personal token: never index it, never leak it through the Referer header.
export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function UnsubscribePage() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-4 py-12">
      {/* useSearchParams needs a Suspense boundary */}
      <Suspense fallback={<p className="text-sm text-text-muted">Loading…</p>}>
        <UnsubscribeClient />
      </Suspense>
    </main>
  );
}
