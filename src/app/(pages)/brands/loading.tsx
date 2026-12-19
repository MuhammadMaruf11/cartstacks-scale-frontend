export default function Loading() {
  return (
    <div role="status" aria-label="Loading brands" className="storefront-skeleton container mx-auto animate-pulse px-4 pb-16 pt-32">
      <div className="mb-8 h-8 w-48 rounded bg-surface-muted" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border-subtle">
            <div className="h-36 bg-surface-muted" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-2/3 rounded bg-surface-muted" />
              <div className="h-3 w-full rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
