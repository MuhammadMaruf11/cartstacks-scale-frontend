"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { pollInterval } from "@/lib/dbBackup";
import { dbBackupService as api } from "@/services/dbBackupService";

const KEY = ["db-backup"] as const;

// All of these hit routes that require system.db_backup; pass `enabled` from the permission check.
export const useBackupHealth = (enabled = true) => useQuery({ queryKey: [...KEY, "health"], queryFn: api.health, enabled, staleTime: 30_000, retry: false, refetchOnWindowFocus: false });

/** Polls every 3 s ONLY while a backup is queued or running. */
export const useBackupList = (page: number, enabled = true) =>
  useQuery({ queryKey: [...KEY, "list", page], queryFn: () => api.list({ page, limit: 10 }), enabled, placeholderData: (prev) => prev, retry: false, refetchInterval: (q) => pollInterval(q.state.data?.items) });

export const useStartBackup = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.start(),
    onSuccess: (job) => { toast.success(`Backup ${job.id} queued. It runs in the background.`); qc.invalidateQueries({ queryKey: [...KEY, "list"] }); },
    onError: (err: any) => { toast.error(apiErrorMessage(err, "Could not start the backup. Nothing was stored.")); qc.invalidateQueries({ queryKey: [...KEY, "list"] }); },
  });
};
