/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { readBlobError } from "@/lib/subscriberCsv";

function filenameFrom(cd: unknown, fallback: string) {
  return /filename="?([^";]+)"?/.exec(String(cd ?? ""))?.[1] ?? fallback;
}
function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    // revoke after the click has been handled by the browser
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export const campaignService = {
  getAll: async (params?: { page?: number; limit?: number; search?: string; status?: string }) => {
    const { data } = await clientApi.get(endpoints.campaign.list, { params });
    return data;
  },
  /**
   * PHASE 06A — downloads the campaign list as CSV, with the same search / status filters as getAll. Read as a Blob so the
   * UTF-8 BOM the server writes is saved byte for byte (a text response would drop it). Throws Error(message) — the
   * server's own message (empty result, bad filter, no permission) when it sent one.
   */
  exportCsv: async (params?: { search?: string; status?: string }): Promise<{ rows: number }> => {
    try {
      const res = await clientApi.get(endpoints.campaign.export, { params, responseType: "blob" });
      saveBlob(res.data as Blob, filenameFrom(res.headers["content-disposition"], "cartstacks-scale-campaigns-export.csv"));
      return { rows: Number(res.headers["x-export-rows"] ?? 0) };
    } catch (err) {
      throw new Error(await readBlobError((err as any)?.response?.data, "The campaign export could not be created. Please try again."));
    }
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.campaign.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.campaign.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.campaign.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.campaign.delete(id));
    return data;
  },
};
