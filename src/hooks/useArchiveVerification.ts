"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { csvArchiveService } from "@/services/csvArchiveService";
import { dbBackupService } from "@/services/dbBackupService";
import { runPollInterval, type VerifyKind } from "@/lib/archiveVerification";

// PHASE 09CC: one set of hooks for both kinds. The only polled request is the active RUN, every 2.5 s, and only while it is QUEUED/RUNNING;
// it stops on COMPLETED/INTERRUPTED or on a load error. `latest` is read once per mount/refresh (no interval).
const svc = (k: VerifyKind) => (k === "CSV_ARCHIVE" ? csvArchiveService : dbBackupService);
const listKey = (k: VerifyKind) => (k === "CSV_ARCHIVE" ? ["csv-archive", "list"] : ["db-backup", "list"]);

export const useVerificationLatest = (kind: VerifyKind, id: string, enabled = true) =>
  useQuery({ queryKey: ["archive-verification", kind, "latest", id], queryFn: () => svc(kind).latestVerification(id), enabled: enabled && !!id, retry: false, refetchOnWindowFocus: false, staleTime: 0 });

export const useVerificationRun = (kind: VerifyKind, runId: string | null, enabled = true) =>
  useQuery({
    queryKey: ["archive-verification", kind, "run", runId], queryFn: () => svc(kind).verificationRun(runId as string), enabled: enabled && !!runId, retry: false, refetchOnWindowFocus: false,
    refetchInterval: (q) => runPollInterval(q.state.data, q.state.status === "error"),
  });

/** POST /verifications. The caller handles errors (409/422/429/network/permission) so it can explain them in the panel. */
export const useStartVerification = (kind: VerifyKind) => useMutation({ mutationFn: (id: string) => svc(kind).startVerification(id) });

export function useRefreshAfterVerification(kind: VerifyKind, id: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["archive-verification", kind, "latest", id] });
    void qc.invalidateQueries({ queryKey: listKey(kind) });
  };
}
