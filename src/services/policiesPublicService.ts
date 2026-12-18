/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// Server-side fetch (used from Server Components) for the storefront's
// static content pages (terms/privacy/refund), which map 1:1 to the
// backend's Policy records by `type`.
export async function getPolicyByType() {
  try {
    const res = await api<any>(endpoints.policies.list, {
      next: { revalidate: 3600 },
    });
    return res.data;
  } catch {
    return null;
  }
}
