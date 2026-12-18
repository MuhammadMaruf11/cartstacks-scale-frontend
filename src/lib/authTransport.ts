export type AuthContext = "admin" | "customer";
type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
type LockManagerLike = { request<T>(name: string, callback: () => Promise<T>): Promise<T> };

const CSRF_ENDPOINT = "/v1/auth/csrf";
const CSRF_HEADER = "X-CSRF-Token";
const CONTEXT_HEADER = "X-Auth-Context";
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
// Bound only auth/session bootstrap calls so an unreachable API becomes a
// retryable state instead of an unending login/account spinner.
export const AUTH_REQUEST_TIMEOUT_MS = 15_000;

let csrfToken: string | null = null;
let csrfRequest: Promise<string> | null = null;
const refreshFlights: Partial<Record<AuthContext, Promise<void>>> = {};

export function isUnsafeMethod(method?: string): boolean {
  return UNSAFE_METHODS.has((method ?? "GET").toUpperCase());
}

export function authContextHeaders(context: AuthContext, csrf?: string): Record<string, string> {
  return {
    [CONTEXT_HEADER]: context,
    ...(csrf ? { [CSRF_HEADER]: csrf } : {}),
  };
}

/** Axios normalizes header names; read the explicit session context without
 * assuming that the original caller's casing survives that normalization. */
export function authContextFromHeaders(
  headers: { get?: (name: string) => unknown; [key: string]: unknown } | null | undefined,
  fallback: AuthContext,
): AuthContext {
  const value = headers?.get?.("X-Auth-Context") ??
    headers?.["X-Auth-Context"] ?? headers?.["x-auth-context"];
  return value === "admin" || value === "customer" ? value : fallback;
}

/** The value remains in this module's memory only; the backend owns the signed readable CSRF cookie. */
export function getCsrfToken(apiOrigin: string, fetcher: FetchLike = fetch): Promise<string> {
  if (csrfToken) return Promise.resolve(csrfToken);
  if (csrfRequest) return csrfRequest;
  const url = new URL(CSRF_ENDPOINT, apiOrigin).toString();
  csrfRequest = fetcher(url, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
    headers: { Accept: "application/json" },
  }).then(async (response) => {
    if (!response.ok) throw new Error("Could not initialize secure request protection");
    const body = await response.json() as { data?: { csrfToken?: unknown }; csrfToken?: unknown };
    const value = body.data?.csrfToken ?? body.csrfToken;
    if (typeof value !== "string" || !value) throw new Error("Could not initialize secure request protection");
    csrfToken = value;
    return value;
  }).finally(() => { csrfRequest = null; });
  return csrfRequest;
}

export function invalidateCsrfToken(): void {
  csrfToken = null;
}

/** Same-tab single flight plus a browser lock serializes refreshes between tabs without storing session secrets. */
export function coordinateRefresh(context: AuthContext, refresh: () => Promise<void>, locks?: LockManagerLike): Promise<void> {
  const existing = refreshFlights[context];
  if (existing) return existing;
  const browserLocks = locks ?? (typeof navigator !== "undefined"
    ? (navigator as Navigator & { locks?: LockManagerLike }).locks
    : undefined);
  const lockName = `bikubuy-auth-refresh-${context}`;
  const flight = browserLocks
    ? browserLocks.request(lockName, () => refreshOncePerCrossTabWindow(context, refresh))
    : coordinateCrossTab(context, refresh);
  refreshFlights[context] = flight;
  void flight.finally(() => {
    if (refreshFlights[context] === flight) delete refreshFlights[context];
  }).catch(() => undefined);
  return flight;
}

async function refreshOncePerCrossTabWindow(context: AuthContext, refresh: () => Promise<void>): Promise<void> {
  const key = `bikubuy-auth-refresh-lock-${context}`;
  const now = Date.now();
  try {
    const state = JSON.parse(window.localStorage.getItem(key) ?? "null") as { completedAt?: number } | null;
    if (state?.completedAt && state.completedAt >= now - 30_000) return;
  } catch { /* Web Locks still provide mutual exclusion when storage is unavailable. */ }
  await refresh();
  try { window.localStorage.setItem(key, JSON.stringify({ owner: "", expiresAt: 0, completedAt: Date.now() })); } catch { /* in-memory single flight remains active */ }
}

async function coordinateCrossTab(context: AuthContext, refresh: () => Promise<void>): Promise<void> {
  let attempted = false;
  if (typeof window !== "undefined") {
    try {
      const storage = window.localStorage;
      const key = `bikubuy-auth-refresh-lock-${context}`;
      const owner = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const expiresAt = Date.now() + 30_000;
      while (Date.now() < expiresAt) {
        const raw = storage.getItem(key);
        let current: { owner: string; expiresAt: number; completedAt?: number } | null = null;
        try { current = raw ? JSON.parse(raw) : null; } catch { current = null; }
        if (current?.completedAt && current.completedAt >= expiresAt - 60_000) return;
        if (!current || current.expiresAt <= Date.now()) {
          storage.setItem(key, JSON.stringify({ owner, expiresAt: Date.now() + 20_000 }));
          await new Promise((resolve) => setTimeout(resolve, 40));
          let confirmed: { owner?: string } | null = null;
          try { confirmed = JSON.parse(storage.getItem(key) ?? "null"); } catch { confirmed = null; }
          if (confirmed?.owner === owner) {
            attempted = true;
            const renew = setInterval(() => {
              try { storage.setItem(key, JSON.stringify({ owner, expiresAt: Date.now() + 20_000 })); } catch { /* lease expires safely */ }
            }, 5_000);
            try {
              await refresh();
              storage.setItem(key, JSON.stringify({ owner: "", expiresAt: 0, completedAt: Date.now() }));
            } finally {
              clearInterval(renew);
              try {
                const final: { owner?: string } | null = JSON.parse(storage.getItem(key) ?? "null");
                if (final?.owner === owner) storage.removeItem(key);
              } catch { /* a lock timeout will allow another tab to recover */ }
            }
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error("Session refresh coordination timed out");
    } catch (error) {
      // If browser storage is blocked, the channel path below still coordinates capable browsers.
      if (attempted || (error instanceof Error && error.message.includes("timed out"))) throw error;
    }
  }
  if (typeof BroadcastChannel !== "undefined") return coordinateWithBroadcast(context, refresh);
  return refresh();
}

/** Fallback cross-tab mutex. Broadcast messages carry only context/coordination IDs, never credentials. */
function coordinateWithBroadcast(context: AuthContext, refresh: () => Promise<void>): Promise<void> {
  const channel = new BroadcastChannel(`bikubuy-auth-refresh-${context}`);
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const contenders = new Set<string>([id]);
  return new Promise<void>((resolve, reject) => {
    let settled = false;
    let activeLeader: string | null = null;
    let amLeader = false;
    const finish = (error?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      channel.close();
      error ? reject(error) : resolve();
    };
    const timeout = setTimeout(() => finish(new Error("Session refresh coordination timed out")), 30_000);
    channel.onmessage = (event: MessageEvent<{ type?: string; id?: string }>) => {
      const message = event.data;
      if (!message?.id || message.id === id) return;
      if (message.type === "request") contenders.add(message.id);
      if (message.type === "request" && amLeader) channel.postMessage({ type: "started", id });
      if (message.type === "started") activeLeader = message.id;
      if (message.type === "done") finish();
      if (message.type === "failed") finish(new Error("Session refresh failed in another tab"));
    };
    channel.postMessage({ type: "request", id });
    setTimeout(async () => {
      if (settled) return;
      if (activeLeader) return;
      const leader = [...contenders].sort()[0];
      if (leader !== id) return;
      amLeader = true;
      channel.postMessage({ type: "started", id });
      try {
        await refresh();
        channel.postMessage({ type: "done", id });
        finish();
      } catch (error) {
        channel.postMessage({ type: "failed", id });
        finish(error);
      }
    }, 40);
  });
}

export function resetAuthTransportForTests(): void {
  csrfToken = null;
  csrfRequest = null;
  delete refreshFlights.admin;
  delete refreshFlights.customer;
}
