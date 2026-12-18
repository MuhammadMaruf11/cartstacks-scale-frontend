"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { historicalOrderImportService as api } from "@/services/historicalOrderImportService";
import { shouldContinueRun, type HistBatch, type HistRunResult } from "@/lib/historicalOrderImport";

const KEY = ["historical-order-import"] as const;

// All of these hit routes that require orders.import; pass `enabled` from the permission check.
export const useHistDefaults = (enabled = true) =>
  useQuery({ queryKey: [...KEY, "defaults"], queryFn: api.defaults, enabled, staleTime: 1000 * 60 * 30 });

export const useHistSample = () =>
  useMutation({ mutationFn: api.sample, onError: (err: any) => toast.error(apiErrorMessage(err, "Could not load the sample")) });

export const useHistHistory = (page: number, enabled = true) =>
  useQuery({ queryKey: [...KEY, "list", page], queryFn: () => api.list({ page, limit: 10 }), enabled, placeholderData: (prev) => prev });

export const useHistBatch = (id: string | null) =>
  useQuery({ queryKey: [...KEY, "detail", id], queryFn: () => api.detail(id as string), enabled: !!id });

export const useHistRows = (id: string | null, status: string, page: number, limit = 50) =>
  useQuery({
    queryKey: [...KEY, "rows", id, status, page, limit],
    queryFn: () => api.rows(id as string, { status, page, limit }),
    enabled: !!id,
    placeholderData: (prev) => prev,
  });

/** Preview is a mutation that can be cancelled (AbortController) so the page never stays stuck on a slow upload. */
export const useHistPreview = () => {
  const qc = useQueryClient();
  const abort = useRef<AbortController | null>(null);
  const m = useMutation({
    mutationFn: (v: { file: File; options: Record<string, unknown>; onUploadProgress?: (pct: number) => void }) => {
      abort.current = new AbortController();
      return api.preview({ ...v, signal: abort.current.signal });
    },
    onSuccess: (p) => {
      qc.setQueryData([...KEY, "detail", p.batch.id], p.batch);
      qc.invalidateQueries({ queryKey: [...KEY, "list"] });
    },
    onError: (err: any) => {
      if (err?.code === "ERR_CANCELED") return;
      toast.error(apiErrorMessage(err, "Could not read the file"));
    },
    onSettled: () => { abort.current = null; },
  });
  return { ...m, cancel: () => abort.current?.abort() };
};

export const useHistDiscard = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: string | { id: string; confirm?: boolean }) => (typeof v === "string" ? api.discard(v) : api.discard(v.id, v.confirm === true)),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not discard")),
  });
};

/**
 * Runs confirm / retry repeatedly (about 200 orders per call) until the server reports nothing is left. Each call is short, so the
 * page stays responsive and shows progress after every call. A second press while running is ignored (the mutation is pending, and
 * the server also refuses a second request on a batch it is already processing). Stop = finish the current call, then stop; the
 * batch stays PROCESSING and can be continued later.
 */
export const useHistRun = (onProgress?: (b: HistBatch) => void) => {
  const qc = useQueryClient();
  const stop = useRef(false);
  const busy = useRef(false);
  const m = useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: "confirm" | "retry" | "resume" }) => {
      if (busy.current) throw new Error("ALREADY_RUNNING");
      busy.current = true;
      stop.current = false;
      try {
        let last: HistRunResult = await api[kind](id);
        onProgress?.(last.batch);
        let calls = 1;
        while (shouldContinueRun(last, calls, stop.current)) {
          last = await api.confirm(id); // continuing PROCESSING rows; failed rows are only retried by an explicit Retry
          onProgress?.(last.batch);
          calls++;
        }
        return { batch: last.batch, stopped: stop.current && last.hasMore };
      } finally {
        busy.current = false;
      }
    },
    onSuccess: (r, v) => { qc.setQueryData([...KEY, "detail", v.id], r.batch); },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      if (err?.message === "ALREADY_RUNNING") return;
      toast.error(apiErrorMessage(err, "The import stopped"));
    },
  });
  return { ...m, requestStop: () => { stop.current = true; } };
};

/** PHASE 08C: retry ONE failed row. Refused by the server while the batch is running, so a double click is harmless. */
export const useHistRetryRow = () => {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: ({ id, rowId }: { id: string; rowId: string }) => api.retryRow(id, rowId),
    onSuccess: (r, v) => {
      qc.setQueryData([...KEY, "detail", v.id], r.batch);
      if (r.row?.status === "IMPORTED") toast.success("The order was imported.");
      else if (r.row?.status === "DUPLICATE") toast("This order already exists; the row was marked as a duplicate.");
      else toast.error("The row failed again. See the reason on the row.");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => toast.error(apiErrorMessage(err, "Could not retry this row")),
  });
  return m;
};
