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
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 py-14 text-center text-red-700">
      <p>{message}</p>
      <Link href={retryHref} className="mt-3 inline-block rounded border border-red-300 px-4 py-1.5 text-sm hover:bg-red-100">
        Try again
      </Link>
    </div>
  );
}
