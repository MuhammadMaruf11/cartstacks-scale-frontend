import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// Server-side fetch for the homepage hero slider — reads the same Banner
// table the admin panel manages (GET /v1/banners is public).
export async function getActiveBanners() {
  try {
    const res = await api<any>(endpoints.banners.list, {
      params: { isActive: true, limit: 10 },
      next: { revalidate: 60 },
    });
    return res.data?.data ?? [];
  } catch {
    return [];
  }
}
