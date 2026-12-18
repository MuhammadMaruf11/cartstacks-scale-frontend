"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { productImportService } from "@/services/bulkUploadService";

// All of these hit routes that require products.import; pass `enabled` from the permission check.
export const useProductImportHistory = (page: number, enabled = true) =>
  useQuery({
    queryKey: ["product-imports", "list", page],
    queryFn: () => productImportService.list({ page, limit: 10 }),
    enabled,
    placeholderData: (prev) => prev,
  });

export const useProductImportPreview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: productImportService.preview,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["product-imports"] }),
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not read the file")),
  });
};

export const useProductImportRun = (kind: "confirm" | "retry" | "discard" | "detail") => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => productImportService[kind](id),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["product-imports"] });
      if (kind === "confirm" || kind === "retry") qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: any) => toast.error(apiErrorMessage(err, "Import failed")),
  });
};
