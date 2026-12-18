import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// Server-side fetch for public category pages.
export async function getCategoryBySlug(slug: string) {
  try {
    const res = await api<any>(endpoints.categories.detail(slug), {
      next: { revalidate: 60 },
    });
    return res.data;
  } catch {
    return null;
  }
}

// Full root-to-leaf category tree — used for the "All Categories" listing
// page's sidebar (no single category context to build a breadcrumb from).
export async function getCategoryTree() {
  try {
    const res = await api<any>(endpoints.categories.tree, {
      next: { revalidate: 300 },
    });
    return res.data ?? [];
  } catch {
    return [];
  }
}

// P9: the SITEMAP must know when the category API failed. getCategoryTree() above
// deliberately degrades to [] for UI use (header/sidebar must not crash a page);
// for the sitemap that same behaviour silently produced an incomplete file. This
// variant throws instead, so the failure can be logged and handled.
export async function getCategoryTreeStrict() {
  const res = await api<any>(endpoints.categories.tree, {
    next: { revalidate: 300 },
  });
  return res.data ?? [];
}

