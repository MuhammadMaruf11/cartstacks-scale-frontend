/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// Server-side fetch of the store's public contact addresses (managed in the
// admin panel under Contact Address).
export async function getContactAddresses() {
  try {
    const res = await api<any>(endpoints.contact.addresses, { next: { revalidate: 3600 } });
    return res.data ?? [];
  } catch {
    return [];
  }
}
