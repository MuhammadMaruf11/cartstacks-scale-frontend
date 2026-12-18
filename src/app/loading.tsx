export default function Loading() {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-(--color-bg,#f8fafc) text-(--color-text,#334155)">
      <div className="relative flex flex-col items-center gap-4">
        {/* Glowing Ambient Background Effect using Primary color */}
        <div className="absolute -inset-4 rounded-full bg-primary/20 blur-xl animate-pulse" />

        {/* Spinner Box with Dynamic Border & Card Background */}
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-secondary/20 bg-white shadow-2xl">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>

        {/* Status Text using Secondary & Accent styles */}
        <div className="flex flex-col items-center gap-1">
          <h2 className="text-sm font-semibold tracking-wider uppercase text-secondary">
            Loading System
          </h2>
          <p className="text-xs text-primary/70 animate-pulse font-medium">
            Preparing your workspace...
          </p>
        </div>
      </div>
    </div>
  );
}
