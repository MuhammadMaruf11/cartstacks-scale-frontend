"use client";

import Link from "next/link";

// Route-level error UI for /brands and /shops (used by their error.tsx). A
// missing / inactive page is a 404 (notFound()); this is for real failures.
export default function RouteError({
  reset,
  backHref,
  backLabel,
}: {
  reset: () => void;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div role="alert" className="container mx-auto px-3 pb-16 pt-40 text-center">
      <h1 className="text-2xl font-bold text-secondary">Something went wrong</h1>
      <p className="mt-2 text-text-muted">We couldn&apos;t load this page. Please try again.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="min-h-11 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Try again
        </button>
        <Link href={backHref} className="inline-flex min-h-11 items-center rounded-lg border border-border-subtle px-5 py-2 text-sm text-text-secondary transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
