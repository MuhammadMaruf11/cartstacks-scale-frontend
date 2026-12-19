import type { Metadata } from "next";
import RecoverClient from "./_components/RecoverClient";

// The recovery token lives in the URL fragment (never sent to the server), but keep the page out of indexes and
// referrers anyway.
export const metadata: Metadata = {
  title: "Restore your cart",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RecoverCartPage() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-12">
      <RecoverClient />
    </main>
  );
}
