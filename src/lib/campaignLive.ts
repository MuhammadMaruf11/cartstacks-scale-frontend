// PURE helpers for the live campaign monitor (no React, no network) so they can be tested with plain asserts.
// Event contract (backend newsletter-events.hub.ts):
//   hello    { campaignId, cursor, campaignStatus, counters, replaying }
//   recipient{ id, recipientId, event, fromStatus, toStatus, displayStatus, attempt, reason, providerMessageId, sourceType, at }  (SSE id = event id)
//   counters { campaignStatus, counters }
//   resync   { cursor }   -> too far behind: reload the authoritative state
//   heartbeat{ t }

export type DisplayStatus = "PENDING" | "SENDING" | "ACCEPTED" | "FAILED" | "RETRY" | "UNKNOWN" | "EXCLUDED";

export interface Counters {
  total: number; eligible: number; excluded: number; pending: number; sending: number;
  accepted: number; failed: number; retry: number; unknown: number;
}

export interface SseFrame { id?: string; event?: string; data: string }

/** Splits a text/event-stream buffer into complete frames; returns the unparsed remainder. Ignores comment lines. */
export function parseSseFrames(buffer: string): { frames: SseFrame[]; rest: string } {
  const frames: SseFrame[] = [];
  let rest = buffer.replace(/\r\n/g, "\n");
  let i: number;
  while ((i = rest.indexOf("\n\n")) !== -1) {
    const raw = rest.slice(0, i);
    rest = rest.slice(i + 2);
    const f: SseFrame = { data: "" };
    const data: string[] = [];
    for (const line of raw.split("\n")) {
      if (line.startsWith(":")) continue;
      const c = line.indexOf(":");
      const field = c === -1 ? line : line.slice(0, c);
      const value = c === -1 ? "" : line.slice(c + 1).replace(/^ /, "");
      if (field === "data") data.push(value);
      else if (field === "id") f.id = value;
      else if (field === "event") f.event = value;
    }
    if (!data.length) continue;
    f.data = data.join("\n");
    frames.push(f);
  }
  return { frames, rest };
}

export interface RowUpdate {
  displayStatus: DisplayStatus;
  attempt: number | null;
  reason: string | null;
  at: string;
  eventId: string;
}

export interface LiveState {
  /** highest event id seen (decimal string); used as Last-Event-ID on reconnect */
  cursor: string | null;
  /** ids already applied: duplicates are ignored by id, so a LATE (lower, never seen) id is still applied */
  seen: Record<string, true>;
  campaignStatus: string | null;
  counters: Counters | null;
  updates: Record<string, RowUpdate>;
}

export const initialLiveState = (): LiveState => ({ cursor: null, seen: {}, campaignStatus: null, counters: null, updates: {} });

const gt = (a: string, b: string | null) => (b === null ? true : BigInt(a) > BigInt(b));
const SEEN_MAX = 5000;

function remember(seen: Record<string, true>, id: string): Record<string, true> {
  const next = { ...seen, [id]: true as const };
  const keys = Object.keys(next);
  if (keys.length <= SEEN_MAX) return next;
  // keep the newest half (numeric order); anything older than that is far below any plausible late arrival
  const keep = keys.sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0)).slice(-SEEN_MAX / 2);
  return Object.fromEntries(keep.map((k) => [k, true as const]));
}

/**
 * Applies ONE parsed frame idempotently. Duplicates (same event id) are ignored. An event may legitimately arrive
 * AFTER a higher id (the server delivers late commits): it is applied, but it never overwrites a newer event of the
 * same recipient (per-recipient ordering by event id), so the row converges whatever the arrival order.
 */
export function applyFrame(state: LiveState, frame: SseFrame): LiveState {
  let d: any;
  try { d = JSON.parse(frame.data); } catch { return state; }
  switch (frame.event) {
    case "hello":
      return { ...state, cursor: state.cursor ?? d.cursor ?? null, campaignStatus: d.campaignStatus ?? state.campaignStatus, counters: d.counters ?? state.counters };
    case "counters":
      return { ...state, campaignStatus: d.campaignStatus ?? state.campaignStatus, counters: d.counters ?? state.counters };
    case "recipient": {
      const id = String(frame.id ?? d.id);
      if (!/^\d{1,18}$/.test(id) || state.seen[id]) return state;
      const cursor = gt(id, state.cursor) ? id : state.cursor;
      const current = state.updates[d.recipientId];
      const newer = !!current && !gt(id, current.eventId); // this recipient already shows a later event
      return {
        ...state,
        cursor,
        seen: remember(state.seen, id),
        updates: newer
          ? state.updates
          : { ...state.updates, [d.recipientId]: { displayStatus: d.displayStatus, attempt: d.attempt ?? null, reason: d.reason ?? null, at: d.at, eventId: id } },
      };
    }
    case "resync":
      // the authoritative state is reloaded by the caller; continue from the server's head
      return { ...state, cursor: d.cursor ?? state.cursor, seen: {}, updates: {} };
    default:
      return state;
  }
}

/** Overlays live updates on the rows of the current server page (a newer REST row wins: compared by event time). */
export function overlayRows<T extends { id: string; displayStatus?: string; attempts?: number; failureReason?: string | null; updatedAt?: string }>(
  rows: T[],
  updates: Record<string, RowUpdate>,
): T[] {
  return rows.map((r) => {
    const u = updates[r.id];
    if (!u) return r;
    if (r.updatedAt && new Date(r.updatedAt).getTime() > new Date(u.at).getTime()) return r;
    return {
      ...r,
      displayStatus: u.displayStatus,
      attempts: u.attempt ?? r.attempts,
      failureReason: u.reason ?? (u.displayStatus === "ACCEPTED" ? null : r.failureReason),
      updatedAt: u.at,
    };
  });
}

export const isTerminalCampaign = (s: string | null) => s === "COMPLETED" || s === "COMPLETED_WITH_ERRORS";
