/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// Server-side fetch for public pages that need a site setting (product
// sections, SEO defaults, tracking IDs, etc.)
export async function getPublicSetting(key: string) {
  try {
    const res = await api<any>(endpoints.settings.getPublicByKey(key), {
      next: key === "theme_colors" ? { revalidate: 0 } : { revalidate: 60 },
    });
    return res.data?.value ?? null;
  } catch {
    return null;
  }
}
