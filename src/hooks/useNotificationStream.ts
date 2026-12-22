"use client";

import { useEffect, useRef } from "react";
import { currentContext, refreshAccessToken } from "@/lib/axios";
import siteConfig from "@/config/site.config";
import endpoints from "@/lib/endpoints";
import { useAdminSession } from "@/hooks/useAdminSession";

// Authenticated fetch is used instead of EventSource so the request can carry
// the explicit admin context while the browser attaches its HttpOnly cookies.
//
// On a 401 the same coordinated cookie refresh used by Axios runs. After a few
// consecutive auth failures this stops retrying rather than looping
// forever — the caller is unaffected either way, since the existing 60s
// polling in useAdminNotifications keeps the notification list/unread
// count correct regardless of whether the realtime stream is connected.
//
// Duplicate events: this only ever *invalidates* the notifications query
// (see AdminNavbar's use of this hook) rather than pushing the raw event
// into local state directly, so a duplicate or out-of-order SSE frame just
// causes one extra (idempotent) refetch, never a duplicate list entry.
export function useNotificationStream(onNotification: (notification: unknown) => void, enabled = true) {
  const onNotificationRef = useRef(onNotification);
  onNotificationRef.current = onNotification;
  const session = useAdminSession();

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Only the admin panel has this endpoint — the customer/storefront
    // context never should, and currentContext() already knows the split.
    if (!enabled || currentContext() !== "admin" || !session.isLoggedIn) return;

    let stopped = false;
    let abortController: AbortController | null = null;
    let retryAttempt = 0;
    let consecutiveAuthFailures = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    function scheduleReconnect(explicitDelayMs?: number) {
      if (stopped) return;
      retryAttempt += 1;
      const delay = explicitDelayMs ?? Math.min(1000 * 2 ** retryAttempt, 30_000);
      retryTimer = setTimeout(connect, delay);
    }

    async function connect() {
      if (stopped) return;

      abortController = new AbortController();
      try {
        const res = await fetch(
          `${siteConfig.publicBaseUrl}${endpoints.notifications.stream}`,
          {
            headers: { "X-Auth-Context": "admin", Accept: "text/event-stream" },
            signal: abortController.signal,
            credentials: "include",
          },
        );

        if (res.status === 401) {
          consecutiveAuthFailures += 1;
          if (consecutiveAuthFailures > 3) {
            // Give up quietly — do not loop forever on a genuinely dead
            // session. The 60s poll (useAdminNotifications) is unaffected
            // and remains the source of truth.
            return;
          }
          try {
            await refreshAccessToken("admin");
            scheduleReconnect(500);
          } catch {
            // refreshAccessToken() already signals session expiry on
            // a genuine auth failure — nothing more to do here.
          }
          return;
        }

        if (!res.ok || !res.body) {
          scheduleReconnect();
          return;
        }

        // A real connection succeeded — reset backoff/failure counters.
        retryAttempt = 0;
        consecutiveAuthFailures = 0;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // SSE frames are separated by a blank line; the payload lines
          // within a frame look like "data: <json>".
          let separatorIndex: number;
          while ((separatorIndex = buffer.indexOf("\n\n")) !== -1) {
            const rawEvent = buffer.slice(0, separatorIndex);
            buffer = buffer.slice(separatorIndex + 2);
            const dataLines = rawEvent
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim());
            if (dataLines.length === 0) continue;
            try {
              const parsed = JSON.parse(dataLines.join("\n"));
              onNotificationRef.current(parsed);
            } catch {
              // Malformed/unexpected frame — skip it, don't tear down the
              // whole connection over one bad event.
            }
          }
        }

        if (!stopped) scheduleReconnect();
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "AbortError") return; // unmount, not a failure
        scheduleReconnect();
      }
    }

    connect();

    return () => {
      stopped = true;
      abortController?.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [enabled, session.isLoggedIn]);
}
