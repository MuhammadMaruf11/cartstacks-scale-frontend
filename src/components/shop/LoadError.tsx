import Link from "next/link";

// Shown when a server-side fetch FAILED (network / 5xx) — distinct from a
// genuinely empty list, so an outage never reads as "nothing here".
export default function LoadError({
  message = "We couldn't load this right now.",
  retryHref,
}: {
  message?: string;
  retryHref: string;
}) {
  return (
    <div role="alert" className="rounded-xl border border-error/20 bg-error/10 py-14 text-center text-error">
      <p>{message}</p>
      <Link href={retryHref} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-error/30 px-4 text-sm font-medium transition-colors hover:bg-error/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error">
        Try again
      </Link>
    </div>
  );
}
