// PHASE 04 - first-party visitor tracker (browser singleton). One batched request per page view / interval / hide, never
// per event. Every public function is wrapped: a tracking failure can never throw into, block or slow the storefront.
// Rules and the list of collected data: docs/04-visitor-tracking.md. Pure logic + tests: visitorTrackingCore.ts, tests/p04.
import siteConfig from "@/config/site.config";
import endpoints from "@/lib/endpoints";
import { authContextHeaders, getCsrfToken } from "@/lib/authTransport";
import {
  adoptSession,
  categorySlugFromPath,
  clearTrackingStorage,
  createActiveTimer,
  createIdState,
  createQueue,
  createWindowGuard,
  externalReferrer,
  extractUtm,
  getVisitorId,
  getStoredSessionKey,
  parseCollectorResponse,
  QUEUE_STORAGE_KEY,
  randomToken,
  resolveSession,
  safeUrl,
  type ConsentBasis,
  type WireItem,
} from "@/lib/visitorTrackingCore";

const FLUSH_DELAY_MS = 1_000;
const DURATION_INTERVAL_MS = 30_000;
const MIN_DURATION_STEP_MS = 3_000;
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_AUTO_RETRIES = 8;
const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 60_000;

export type TrackedEventType =
  | "product_view" | "product_click" | "search" | "category_navigation" | "add_to_cart"
  | "remove_from_cart" | "checkout_started" | "order_created" | "order_completed" | "banner_click"
  | "product_compare" | "scroll_depth" | "outbound_click" | "cta_click";

type Cfg = { enabled: boolean; consent: ConsentBasis | null; timeoutMs: number };

const ids = createIdState();
const queue = createQueue();
const guard = createWindowGuard();
let cfg: Cfg = { enabled: false, consent: null, timeoutMs: 30 * 60_000 };
let active = false;
let listenersBound = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let intervalTimer: ReturnType<typeof setInterval> | null = null;
let view: { id: string; timer: ReturnType<typeof createActiveTimer>; lastSent: number; path: string } | null = null;
let landingPending = true; // the external referrer belongs to the first view of a page load only
let lastPath: string | null = null;
let flushInProgress = false;
let flushController: AbortController | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let retryExhausted = false;
let consentGeneration = 0;
let lastOverflowWarning = 0;
let scrollMilestones = new Set<number>();
let lastScrollCheck = 0;

const storage = (): Storage | null => {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
};
const isPreview = () => typeof window !== "undefined" && window.location.pathname.startsWith("/homepage-preview");
const safe = <T,>(fn: () => T, fallback: T): T => { try { return fn(); } catch { return fallback; } };

// ------------------------------------------------------------------ configuration (called from <PageViewTracker/>)

export function configureVisitorTracker(next: { enabled: boolean; consent: ConsentBasis | null; sessionTimeoutMinutes: number; clearPending?: boolean }) {
  safe(() => {
    if (typeof window === "undefined") return;
    const wasActive = active;
    cfg = { enabled: next.enabled, consent: next.consent, timeoutMs: next.sessionTimeoutMinutes * 60_000 };
    active = cfg.enabled && cfg.consent !== null && !isPreview();
    if (active) {
      restorePendingQueue();
      void getCsrfToken(siteConfig.publicBaseUrl).catch(() => undefined);
      bindListeners();
      if (!intervalTimer) intervalTimer = setInterval(onInterval, DURATION_INTERVAL_MS);
      if (queue.size) scheduleFlush();
    } else {
      if (wasActive) {
        consentGeneration += 1;
        flushController?.abort();
        flushController = null;
      }
      if (next.clearPending) {
        queue.clear();
        removePersistedQueue();
        guard.reset();
      }
      stopTimers();
      view = null;
      lastPath = null;
      // Consent withdrawn (not merely "setting still loading"): nothing identifying stays on the device.
      if (next.clearPending) clearTrackingStorage(storage(), ids);
    }
  }, undefined);
}

function stopTimers() {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  if (intervalTimer) { clearInterval(intervalTimer); intervalTimer = null; }
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
}

// ------------------------------------------------------------------ page views

/** Called once per path change by usePageViewTracker (which already de-duplicates per path). */
export function trackPageView(pathname: string, search: string, title: string): boolean {
  return safe(() => {
    if (!active || !pathname) return false;
    const now = Date.now();
    endCurrentView(now);
    const id = randomToken();
    const timer = createActiveTimer();
    if (typeof document === "undefined" || document.visibilityState !== "hidden") timer.start(now);
    view = { id, timer, lastSent: 0, path: pathname };

    const item: WireItem = { k: "pv", id, path: safeUrl(pathname, search), title: title.slice(0, 200), at: now };
    scrollMilestones = new Set<number>();
    lastScrollCheck = 0;
    const utm = extractUtm(search);
    if (utm) item.utm = utm;
    if (landingPending) {
      const ref = externalReferrer(document.referrer, window.location.hostname);
      if (ref) item.ref = ref;
      landingPending = false;
    }
    enqueue(item);
    lastPath = pathname;

    // Category navigation = reaching a category page (no per-link handlers, so it can never double count or miss a link).
    const slug = categorySlugFromPath(pathname);
    if (slug) trackEvent("category_navigation", { categorySlug: slug }, { dedupeKey: `cat:${slug}`, windowMs: 2_000 });

    scheduleFlush();
    return true;
  }, false);
}

function endCurrentView(now: number) {
  if (!view) return;
  view.timer.pause(now);
  enqueueDuration(now, true);
  view = null;
}

function enqueueDuration(now: number, force = false) {
  if (!view) return;
  const ms = Math.round(view.timer.elapsed(now));
  if (ms <= 0) return;
  if (!force && ms - view.lastSent < MIN_DURATION_STEP_MS) return; // no request for a negligible change
  view.lastSent = ms;
  enqueue({ k: "pd", id: view.id, ms });
}

// ------------------------------------------------------------------ events

export function trackEvent(
  type: TrackedEventType,
  props: Record<string, string | number | undefined | null>,
  opts: { id?: string; dedupeKey?: string; windowMs?: number } = {},
): boolean {
  return safe(() => {
    if (!active) return false;
    if (opts.dedupeKey && !guard.shouldSend(`${type}|${opts.dedupeKey}`, opts.windowMs ?? 1_000)) return false;
    const clean: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== "") clean[k] = v;
    enqueue({ k: "ev", id: opts.id && /^[A-Za-z0-9_-]{8,64}$/.test(opts.id) ? opts.id : randomToken(), type, props: clean, path: lastPath ?? undefined, at: Date.now() });
    scheduleFlush();
    return true;
  }, false);
}

// ------------------------------------------------------------------ lifecycle

function bindListeners() {
  if (listenersBound || typeof document === "undefined") return;
  listenersBound = true;
  document.addEventListener("visibilitychange", () => {
    safe(() => {
      if (!active) return;
      const now = Date.now();
      if (document.visibilityState === "hidden") {
        view?.timer.pause(now);
        enqueueDuration(now, true);
        flush(true); // keepalive credentialed fetch is used for the final batch.
      } else {
        view?.timer.start(now);
        if (queue.size) scheduleFlush();
      }
    }, undefined);
  });
  // pagehide covers tab close / navigation away / bfcache where visibilitychange may not be the last event.
  window.addEventListener("pagehide", () => {
    safe(() => {
      if (!active) return;
      const now = Date.now();
      view?.timer.pause(now);
      enqueueDuration(now, true);
      flush(true);
    }, undefined);
  });
  window.addEventListener("online", () => { if (active && queue.size) retryNow(); });
  window.addEventListener("scroll", () => {
    if (!active || typeof document === "undefined" || document.visibilityState === "hidden") return;
    const now = Date.now();
    if (now - lastScrollCheck < 250) return;
    lastScrollCheck = now;
    const root = document.documentElement;
    const height = Math.max(root.scrollHeight, document.body?.scrollHeight ?? 0);
    if (height <= window.innerHeight) return;
    const percent = Math.min(100, Math.floor(((window.scrollY + window.innerHeight) / height) * 100));
    for (const milestone of [25, 50, 75, 100]) {
      if (percent >= milestone && !scrollMilestones.has(milestone)) {
        scrollMilestones.add(milestone);
        trackEvent("scroll_depth", { depth: milestone }, { dedupeKey: `${lastPath ?? ""}:${milestone}`, windowMs: 60 * 60_000 });
      }
    }
  }, { passive: true });
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const cta = target.closest<HTMLElement>("[data-analytics-cta]")?.dataset.analyticsCta;
    if (cta && /^[A-Za-z0-9_-]{1,120}$/.test(cta)) trackEvent("cta_click", { placement: cta }, { dedupeKey: cta, windowMs: 1_000 });
    const anchor = target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor) return;
    try {
      const destination = new URL(anchor.href, window.location.href);
      if ((destination.protocol === "http:" || destination.protocol === "https:") && destination.hostname !== window.location.hostname) {
        trackEvent("outbound_click", { destinationDomain: destination.hostname.toLowerCase() }, { dedupeKey: destination.hostname.toLowerCase(), windowMs: 500 });
      }
    } catch { /* invalid destinations are ignored */ }
  }, true);
}

function onInterval() {
  safe(() => {
    if (!active || typeof document === "undefined" || document.visibilityState === "hidden") return;
    enqueueDuration(Date.now());
    if (queue.size) flush(false);
  }, undefined);
}

function scheduleFlush() {
  if (flushTimer || typeof window === "undefined") return;
  flushTimer = setTimeout(() => { flushTimer = null; flush(false); }, FLUSH_DELAY_MS);
}

function enqueue(item: WireItem) {
  const dropped = queue.add(item);
  persistQueue();
  if (queue.overflowDropped > lastOverflowWarning) {
    lastOverflowWarning = queue.overflowDropped;
    // Explicit bounded-queue policy: drop oldest pending items and surface the count.
    console.warn(`[visitor-tracking] queue limit reached; oldest pending items dropped (${dropped} total since page load)`);
  }
  if (retryExhausted) { retryExhausted = false; retryAttempt = 0; }
  scheduleFlush();
}

function restorePendingQueue() {
  const s = storage();
  if (!s) return;
  try {
    const raw = s.getItem(QUEUE_STORAGE_KEY);
    if (raw) queue.restore(JSON.parse(raw));
  } catch { /* malformed or unavailable local storage is ignored */ }
}

function persistQueue() {
  try { storage()?.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue.snapshot())); }
  catch { /* delivery remains in memory for this page; storage quota/private mode is tolerated */ }
}

function removePersistedQueue() {
  try { storage()?.removeItem(QUEUE_STORAGE_KEY); } catch { /* storage may be unavailable */ }
}

function retryNow() {
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  retryAttempt = 0;
  retryExhausted = false;
  void flush(false);
}

function scheduleRetry() {
  if (!active || retryTimer || retryExhausted) return;
  if (retryAttempt >= MAX_AUTO_RETRIES) { retryExhausted = true; return; }
  const ceiling = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * (2 ** retryAttempt));
  retryAttempt += 1;
  const delay = Math.min(RETRY_MAX_MS, Math.floor(ceiling * (0.5 + Math.random()))); // bounded 0.5x–1.5x jitter
  retryTimer = setTimeout(() => { retryTimer = null; void flush(false); }, delay);
}

// ------------------------------------------------------------------ transport

export async function flush(unloading: boolean): Promise<void> {
  if (!active || !cfg.consent || !queue.size || flushInProgress) return;
  flushInProgress = true;
  const generation = consentGeneration;
  let failed = false;
  try {
    const now = Date.now();
    const session = resolveSession(storage(), ids, now, cfg.timeoutMs, true);
    const url = `${siteConfig.publicBaseUrl}${endpoints.analytics.collect}`;
    // Several acknowledged batches when the bounded queue accumulated a backlog.
    for (let guardN = 0; guardN < 4 && queue.size && active && generation === consentGeneration; guardN++) {
      const items = queue.peek();
      const body = JSON.stringify({
        visitorId: getVisitorId(storage(), ids),
        sessionId: session.id,
        consent: cfg.consent,
        items,
        screenWidth: window.innerWidth || window.screen?.width,
        screenHeight: window.innerHeight || window.screen?.height,
        language: typeof navigator !== "undefined" ? navigator.language : undefined,
        timezone: safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone, undefined),
      });
      const result = await send(url, body, unloading, generation, items);
      if (!result) { failed = true; break; }
      const acked = queue.ack(result.acknowledged);
      persistQueue();
      retryAttempt = 0;
      retryExhausted = false;
      if (result.sessionId) adoptSession(storage(), ids, result.sessionId, Date.now());
      if (acked < items.length) { failed = true; break; }
    }
  } catch {
    failed = true;
  } finally {
    flushInProgress = false;
    flushController = null;
    if (active && queue.size) {
      if (failed) scheduleRetry();
      else if (!retryExhausted) scheduleFlush();
    }
  }
}

async function send(url: string, body: string, unloading: boolean, generation: number, submitted: WireItem[]): Promise<{ sessionId?: string; acknowledged: Array<{ k: "pv" | "pd" | "ev"; id: string }> } | null> {
  const controller = new AbortController();
  flushController = controller;
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const csrf = await getCsrfToken(siteConfig.publicBaseUrl);
    if (!active || generation !== consentGeneration || controller.signal.aborted) return null;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authContextHeaders("customer", csrf) },
      body,
      keepalive: unloading,
      credentials: "include",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseCollectorResponse(await response.json(), submitted);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    if (flushController === controller) flushController = null;
  }
}

export const visitorTrackerActive = () => active;

/** Return the opaque current session key only while consented collection is active. */
export function getCurrentAnalyticsSessionKey(): string | null {
  return active ? getStoredSessionKey(storage()) : null;
}
