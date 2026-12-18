import Link from "next/link";
import StorefrontShell from "@/components/common/StorefrontShell";

// Rendered inside the root layout (which already provides <html>/<body>), so
// this must NOT emit its own <html>/<body> — that nested the document and
// caused hydration errors. It reuses the shared storefront Header/Footer.
export default function RootNotFound() {
  return (
    <StorefrontShell>
      <div className="flex-1 flex items-center justify-center px-4 pt-28 pb-16">
        <div className="text-center max-w-md">
          <p className="text-6xl font-bold text-gray-200 mb-2">404</p>
          <h1 className="text-2xl font-bold mb-3">Page Not Found</h1>
          <p className="text-gray-500 mb-8">
            The page you&apos;re looking for doesn&apos;t exist or may have been moved.
          </p>
          <Link
            href="/"
            className="inline-block px-6 py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </StorefrontShell>
  );
}
