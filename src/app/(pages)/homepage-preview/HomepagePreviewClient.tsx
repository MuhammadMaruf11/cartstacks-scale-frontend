"use client";

import Link from "next/link";

export default function HomepagePreviewClient({
  message,
  retryHref,
  actionLabel,
}: {
  message: string;
  retryHref: string;
  actionLabel: string;
}) {
  return (
    <main role="alert" className="mx-auto flex min-h-[50vh] w-full max-w-2xl flex-1 items-center px-4 py-16 text-center sm:px-6">
      <div className="storefront-content-card w-full rounded-2xl border p-6 shadow-sm sm:p-10">
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Homepage preview unavailable</h1>
        <p className="mx-auto mt-3 max-w-prose text-sm leading-6 text-text-secondary">{message}</p>
        <Link className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" href={retryHref}>{actionLabel}</Link>
      </div>
    </main>
  );
}
