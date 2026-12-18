"use client";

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
    <div role="alert" className="mx-auto max-w-xl px-6 pb-16 pt-40 text-center text-sm text-text-secondary">
      <p>{message}</p>
      <a className="mt-3 inline-block underline" href={retryHref}>{actionLabel}</a>
    </div>
  );
}
