import Link from "next/link";

interface ComingSoonProps {
  title?: string;
  message?: string;
}

// For features that are intentionally not built yet (e.g. a footer link to
// a page that doesn't exist as a real feature) — distinct from a genuine
// 404: the route resolves, the page renders, it's just honest that the
// content isn't ready, rather than a broken/blank page or a "not found".
export default function ComingSoon({
  title = "Coming Soon",
  message = "This section is currently being prepared. Please check back soon.",
}: ComingSoonProps) {
  return (
    <div className="min-h-[50vh] flex items-center justify-center px-4 py-24">
      <div className="text-center max-w-md">
        <h1 className="text-3xl font-bold mb-3">{title}</h1>
        <p className="text-gray-500 mb-8">{message}</p>
        <Link
          href="/"
          className="inline-block px-6 py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
