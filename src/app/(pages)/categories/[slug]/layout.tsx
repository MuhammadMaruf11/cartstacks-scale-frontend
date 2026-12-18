import { notFound } from "next/navigation";
import { getPublicCategory } from "@/lib/seoServer";

// P9 — correct HTTP status for a missing category.
//
// This route has a `loading.tsx`, which wraps page.tsx in a Suspense boundary and
// lets Next start STREAMING the response (the skeleton) before the page's data has
// resolved. After the first bytes are sent the status line is already 200, so a
// `notFound()` thrown from page.tsx can no longer change it (Next can only add a
// `noindex` robots meta tag at that point) — a deleted/unpublished category would
// answer "200 OK" to crawlers.
//
// A layout renders OUTSIDE that Suspense boundary, so the existence check here
// runs before any streaming starts and `notFound()` yields a real 404.
// getPublicCategory() is request-deduplicated (React cache), so page.tsx's own
// lookup of the same slug is not a second upstream call.
//
// Outage handling is unchanged and now also happens before streaming: only a real
// 404 means "not found"; a backend failure throws → a 5xx that crawlers treat as
// temporary (never a 404 for a live category).
//
// The layout renders no markup of its own, so the category UI is unchanged.
export default async function CategoryLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await getPublicCategory(slug);
  if (!category) notFound();
  return <>{children}</>;
}
