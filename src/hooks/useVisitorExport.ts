"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveCsvFile } from "@/lib/csvDownload";
import { buildExport, exportErrorMessage, exportSummary, type ExportKey } from "@/lib/visitorTraffic";
import { visitorAnalyticsService } from "@/services/visitorAnalyticsService";

export type ExportNotice =
  | { kind: "done"; type: "success" | "warning"; title: string; lines: string[] }
  | { kind: "empty"; message: string }
  | { kind: "error"; message: string; retryable: boolean; key: ExportKey };

// PHASE 05E - one export at a time, for the CURRENTLY selected date params. Fetches fresh data (not the dashboard cache) from the same
// Phase 05A endpoints, builds the CSV in the browser and downloads it. A new export or leaving the page cancels the one in flight.
export function useVisitorExport(dateParams: Record<string, string> | null) {
  const [busyKey, setBusyKey] = useState<ExportKey | null>(null);
  const [notice, setNotice] = useState<ExportNotice | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    async (key: ExportKey) => {
      if (dateParams === null || busyKey !== null) return; // an invalid range exports nothing; never two exports at once
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setBusyKey(key);
      setNotice(null);
      try {
        const out = await buildExport(key, dateParams, visitorAnalyticsService, ctrl.signal);
        if (ctrl.signal.aborted) return;
        if (out.kind === "empty") {
          setNotice({ kind: "empty", message: out.message });
        } else {
          saveCsvFile(out.filename, out.csv);
          setNotice({ kind: "done", ...exportSummary(out) });
        }
      } catch (err) {
        if (ctrl.signal.aborted || (err as { name?: string })?.name === "AbortError" || (err as { code?: string })?.code === "ERR_CANCELED") return;
        setNotice({ kind: "error", key, ...exportErrorMessage(err) });
      } finally {
        if (abortRef.current === ctrl) {
          abortRef.current = null;
          setBusyKey(null);
        }
      }
    },
    [dateParams, busyKey],
  );

  const dismiss = useCallback(() => setNotice(null), []);
  return { run, busyKey, notice, dismiss };
}
