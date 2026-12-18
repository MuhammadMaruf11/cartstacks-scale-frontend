/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
// Mini Phase 10 - state machine of ONE inline Price / Stock editor (idle -> editing -> saving -> idle). Depends on React only;
// the network call is injected (`save`) so it is testable with the project's tiny hooks runtime.
import { useCallback, useRef, useState } from "react";
import { classifySaveError, makeRequestId, validateInlineValue, type InlineKind, type SaveFailure } from "@/lib/inlineProductEdit";

export type EditorMode = "idle" | "editing" | "saving";

export interface SavePayload {
  value: number;
  /** the value the person was looking at when they started editing */
  expected: number;
  requestId: string;
}

export interface UseInlineEditorOptions {
  kind: InlineKind;
  /** the value currently shown in the list */
  current: number;
  save: (payload: SavePayload) => Promise<{ product?: any } | undefined>;
  /** called with the authoritative product row (success, or stale conflict) so the list can be updated */
  onServerProduct?: (product: any) => void;
}

export function useInlineEditor({ kind, current, save, onServerProduct }: UseInlineEditorOptions) {
  const [mode, setMode] = useState<EditorMode>("idle");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const savingRef = useRef(false); // synchronous guard: Enter + click, double click, key repeat can never start a 2nd request
  const baseRef = useRef<number>(current);
  const attemptRef = useRef<{ value: number; expected: number; requestId: string } | null>(null);

  const start = useCallback(() => {
    if (savingRef.current) return;
    baseRef.current = current;
    attemptRef.current = null;
    setDraft(String(current));
    setError(null);
    setNotice(null);
    setSavedAt(null);
    setMode("editing");
  }, [current]);

  const cancel = useCallback(() => {
    if (savingRef.current) return; // a request is in flight: its outcome decides
    attemptRef.current = null;
    setError(null);
    setMode("idle");
  }, []);

  const change = useCallback((text: string) => {
    if (savingRef.current) return;
    setDraft(text);
    setError(null);
  }, []);

  const submit = useCallback(async () => {
    if (savingRef.current) return;
    const checked = validateInlineValue(kind, draft);
    if (!checked.ok) {
      setError(checked.message);
      return;
    }
    if (checked.value === baseRef.current && checked.value === current) {
      attemptRef.current = null;
      setError(null);
      setMode("idle"); // nothing changed: no request
      return;
    }
    savingRef.current = true;
    setError(null);
    setMode("saving");
    // The SAME save (same value, same displayed value) keeps its request id across retries; a different value gets a new one.
    const prev = attemptRef.current;
    const attempt = prev && prev.value === checked.value && prev.expected === baseRef.current ? prev : { value: checked.value, expected: baseRef.current, requestId: makeRequestId() };
    attemptRef.current = attempt;
    try {
      const result = await save({ value: attempt.value, expected: attempt.expected, requestId: attempt.requestId });
      attemptRef.current = null;
      if (result?.product) onServerProduct?.(result.product);
      setMode("idle");
      setSavedAt(Date.now());
    } catch (err) {
      const f: SaveFailure = classifySaveError(err);
      if (f.kind === "stale") {
        attemptRef.current = null;
        if (f.product) onServerProduct?.(f.product);
        setNotice(f.message);
        setMode("idle");
      } else {
        // network / unknown outcome keeps the attempt (retry reuses the request id); a definite rejection starts fresh
        if (f.kind !== "network" && f.kind !== "other") attemptRef.current = null;
        setError(f.message);
        setMode("editing");
      }
    } finally {
      savingRef.current = false;
    }
  }, [kind, draft, current, save, onServerProduct]);

  const dismissNotice = useCallback(() => setNotice(null), []);

  return { mode, draft, error, notice, savedAt, saving: mode === "saving", editing: mode !== "idle", start, cancel, change, submit, dismissNotice };
}
