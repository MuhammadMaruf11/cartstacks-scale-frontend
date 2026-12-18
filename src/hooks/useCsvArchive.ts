"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { csvArchiveService as api } from "@/services/csvArchiveService";
import type { ArchiveSelection } from "@/lib/csvArchive";

const KEY = ["csv-archive"] as const;

// All of these hit routes that require orders.csv_archive; pass `enabled` from the permission check.
export const useArchiveOverview = (enabled = true) => useQuery({ queryKey: [...KEY, "overview"], queryFn: api.overview, enabled, staleTime: 60_000 });

export const useArchiveOrders = (params: Record<string, unknown>, enabled = true) =>
  useQuery({ queryKey: [...KEY, "orders", params], queryFn: () => api.orders(params), enabled, placeholderData: (prev) => prev });

export const useArchiveList = (page: number, enabled = true) =>
  useQuery({ queryKey: [...KEY, "list", page], queryFn: () => api.list({ page, limit: 10 }), enabled, placeholderData: (prev) => prev });

export const useArchiveDetail = (code: string | null) => useQuery({ queryKey: [...KEY, "detail", code], queryFn: () => api.detail(code as string), enabled: !!code, staleTime: 5 * 60_000 });

/** Preview reads only; it never writes anything. */
export const useArchivePreview = () => useMutation({ mutationFn: (s: ArchiveSelection) => api.preview(s) });

export const useCreateArchive = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { selection: ArchiveSelection; expectedOrders: number }) => api.create(v.selection, v.expectedOrders),
    onSuccess: (r) => { toast.success(`Archive ${r.code} created.`); qc.invalidateQueries({ queryKey: [...KEY, "list"] }); },
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not create the archive. Nothing was stored.")),
  });
};
