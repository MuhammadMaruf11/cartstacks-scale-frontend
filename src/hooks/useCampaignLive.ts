"use client";

import { useEffect, useRef, useState } from "react";
import { currentContext, refreshAccessToken } from "@/lib/axios";
import siteConfig from "@/config/site.config";
import endpoints from "@/lib/endpoints";
import { useAdminSession } from "@/hooks/useAdminSession";
import { applyFrame, initialLiveState, parseSseFrames, type LiveState } from "@/lib/campaignLive";

// LIVE CAMPAIGN MONITOR (SSE). Fetch sends the explicit admin context and browser-owned HttpOnly cookies. Differences:
//  - one stream per campaign, opened only while the screen is mounted (cleanup aborts it);
//  - reconnects send `Last-Event-ID` so the server replays what was missed (durable event log);
//  - the stream is a convenience: the REST endpoints stay the source of truth, so `onResync` (called after a
//    reconnect, a `resync` frame or a lost cursor) makes the page reload the authoritative state.
//  - an SSE outage never affects sending; the page simply shows "reconnecting".
export function useCampaignLive(
  campaignId: string,
  opts: { enabled: boolean; onRecipientBatch: () => void; onResync: () => void },
) {
  const session = useAdminSession();
  const [state, setState] = useState<LiveState>(initialLiveState);
  const [connected, setConnected] = useState(false);
  const stateRef = useRef(state);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    if (!opts.enabled || !campaignId || typeof window === "undefined" || currentContext() !== "admin" || !session.isLoggedIn) return;
    let stopped = false;
    let abort: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let authFailures = 0;
    let firstConnect = true;
    let batchTimer: ReturnType<typeof setTimeout> | null = null;
    stateRef.current = initialLiveState();
    setState(stateRef.current);

    const push = (next: LiveState) => {
      stateRef.current = next;
      setState(next);
    };
    const later = (ms: number) => {
      if (stopped) return;
      attempt += 1;
      timer = setTimeout(connect, ms ?? Math.min(1000 * 2 ** attempt, 30_000));
    };

    async function connect() {
      if (stopped) return;
      abort = new AbortController();
      try {
        const headers: Record<string, string> = { "X-Auth-Context": "admin", Accept: "text/event-stream" };
        const last = stateRef.current.cursor;
        if (last) headers["Last-Event-ID"] = last; // recover everything missed while disconnected
        const res = await fetch(`${siteConfig.publicBaseUrl}${endpoints.newsletter.campaignEvents(campaignId)}`, {
          headers, signal: abort.signal, credentials: "include",
        });
        if (res.status === 401) {
          authFailures += 1;
          if (authFailures > 3) return setConnected(false);
          try { await refreshAccessToken("admin"); later(500); } catch { /* session expiry is signaled to the admin shell */ }
          return;
        }
        if (res.status === 403 || res.status === 404) return setConnected(false); // not allowed / gone: do not retry
        if (!res.ok || !res.body) { setConnected(false); return later(Math.min(1000 * 2 ** attempt, 30_000)); }
        attempt = 0;
        authFailures = 0;
        setConnected(true);
        if (!firstConnect) optsRef.current.onResync(); // authoritative reload after any reconnect
        firstConnect = false;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const { frames, rest } = parseSseFrames(buffer);
          buffer = rest;
          let sawRecipient = false;
          let next = stateRef.current;
          for (const f of frames) {
            next = applyFrame(next, f);
            if (f.event === "recipient") sawRecipient = true;
            if (f.event === "resync") optsRef.current.onResync();
          }
          if (next !== stateRef.current) push(next);
          if (sawRecipient && !batchTimer) {
            // event-driven refresh of the visible page (keeps filters/sort/pagination correct), coalesced
            batchTimer = setTimeout(() => { batchTimer = null; optsRef.current.onRecipientBatch(); }, 1200);
          }
        }
        setConnected(false);
        if (!stopped) later(Math.min(1000 * 2 ** attempt, 30_000));
      } catch (e: unknown) {
        if ((e as { name?: string })?.name === "AbortError") return;
        setConnected(false);
        later(Math.min(1000 * 2 ** attempt, 30_000));
      }
    }
    connect();
    return () => {
      stopped = true;
      abort?.abort(); // closes the connection when the screen unmounts / the campaign changes
      if (timer) clearTimeout(timer);
      if (batchTimer) clearTimeout(batchTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [campaignId, opts.enabled, session.isLoggedIn]);

  return { ...state, connected };
}
