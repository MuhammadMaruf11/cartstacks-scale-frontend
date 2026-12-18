/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

export async function getActiveFaqs() {
  try {
    const res = await api<any>(endpoints.queries.list, {
      params: { isActive: true, limit: 100 },
      next: { revalidate: 300 },
    });

    return res.data?.data ?? [];
  } catch {
    return [];
  }
}
