export default function Loading() {
  return (
    <div role="status" aria-label="Loading category" className="storefront-skeleton pt-32 container mx-auto px-3 pb-16 animate-pulse">
      <div className="h-4 w-64 bg-surface-muted rounded mb-6" />
      <div className="h-48 md:h-64 w-full bg-surface-muted rounded-xl mb-8" />
      <div className="grid md:grid-cols-12 gap-8">
        <div className="md:col-span-3 space-y-2">
          <div className="h-4 w-24 bg-surface-muted rounded" />
          <div className="h-3 w-32 bg-surface-muted rounded" />
          <div className="h-3 w-28 bg-surface-muted rounded" />
        </div>
        <div className="md:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-square bg-surface-muted rounded" />
              <div className="h-3 w-3/4 bg-surface-muted rounded" />
              <div className="h-3 w-1/2 bg-surface-muted rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
