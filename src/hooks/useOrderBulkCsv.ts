"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { orderBulkCsvService } from "@/services/orderBulkCsvService";

// All of these hit routes that require orders.import; pass `enabled` from the permission check.
export const useBulkHistory = (page: number, enabled = true) =>
  useQuery({
    queryKey: ["order-bulk-csv", "list", page],
    queryFn: () => orderBulkCsvService.list({ page, limit: 10 }),
    enabled,
    placeholderData: (prev) => prev,
  });

export const useBulkBatch = (id: string | null) =>
  useQuery({
    queryKey: ["order-bulk-csv", "detail", id],
    queryFn: () => orderBulkCsvService.detail(id as string),
    enabled: !!id,
  });

export const useBulkPreview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: orderBulkCsvService.preview,
    onSuccess: (b) => {
      qc.setQueryData(["order-bulk-csv", "detail", b.id], b);
      qc.invalidateQueries({ queryKey: ["order-bulk-csv", "list"] });
    },
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not read the file")),
  });
};

export const useBulkRevalidate = (id: string | null) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { revision: number; edits?: { rowNumber: number; field: string; value: string }[]; removeRows?: number[] }) =>
      orderBulkCsvService.revalidate(id as string, body),
    onSuccess: (b) => {
      qc.setQueryData(["order-bulk-csv", "detail", b.id], b);
      qc.invalidateQueries({ queryKey: ["order-bulk-csv", "list"] });
    },
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not revalidate")),
  });
};

export const useBulkDiscard = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => orderBulkCsvService.discard(id),
    onSettled: () => qc.invalidateQueries({ queryKey: ["order-bulk-csv"] }),
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not discard")),
  });
};

/** Runs confirm / retry repeatedly until the server says nothing is left (50 orders per call). */
export const useBulkRun = (onProgress?: (b: any) => void) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: "confirm" | "retry" }) => {
      let last = await orderBulkCsvService[kind](id);
      onProgress?.(last.batch);
      let guard = 0;
      while (last.hasMore && last.processedThisCall > 0 && guard++ < 40) {
        last = await orderBulkCsvService.confirm(id);
        onProgress?.(last.batch);
      }
      return last.batch;
    },
    onSettled: (_d, _e, v) => {
      qc.invalidateQueries({ queryKey: ["order-bulk-csv"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      void v;
    },
    onError: (err: any) => toast.error(apiErrorMessage(err, "Execution stopped")),
  });
};

// Column help + operation descriptions (needs orders.import, like every route of the page).
export const useBulkGuide = (enabled = true) =>
  useQuery({ queryKey: ["order-bulk-csv", "guide"], queryFn: () => orderBulkCsvService.guide(), enabled, staleTime: 1000 * 60 * 30 });
