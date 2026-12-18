// Plain-assert tests (run with: npx tsx src/lib/campaignLive.test.ts); no test framework is installed.
import assert from "node:assert/strict";
import { applyFrame, initialLiveState, overlayRows, parseSseFrames } from "./campaignLive";

// frame parsing: split across chunks, comments ignored, CRLF tolerated
{
  const a = parseSseFrames("event: hello\ndata: {\"cursor\":\"3\"}\n\n: heartbeat\n\nid: 4\nevent: recipient\ndata: {\"recipi");
  assert.equal(a.frames.length, 1);
  assert.equal(a.frames[0].event, "hello");
  const b = parseSseFrames(a.rest + "entId\":\"r1\"}\r\n\r\n");
  assert.equal(b.frames.length, 1);
  assert.equal(b.frames[0].id, "4");
}

const rec = (id: string, recipientId: string, displayStatus: string, at = "2026-01-01T00:00:10Z") => ({
  id, event: "recipient", data: JSON.stringify({ id, recipientId, displayStatus, attempt: 1, reason: null, at }),
});

// duplicates and out-of-order delivery are ignored; SENDING -> ACCEPTED converges
{
  let s = applyFrame(initialLiveState(), { event: "hello", data: JSON.stringify({ cursor: "10", campaignStatus: "PROCESSING", counters: { total: 2 } }) });
  s = applyFrame(s, rec("11", "r1", "SENDING"));
  s = applyFrame(s, rec("12", "r1", "ACCEPTED"));
  s = applyFrame(s, rec("11", "r1", "SENDING")); // late duplicate
  assert.equal(s.updates.r1.displayStatus, "ACCEPTED");
  assert.equal(s.cursor, "12");
}

// counters events replace the counters; completion status is kept
{
  let s = applyFrame(initialLiveState(), { event: "counters", data: JSON.stringify({ campaignStatus: "COMPLETED", counters: { total: 5, accepted: 5 } }) });
  assert.equal(s.campaignStatus, "COMPLETED");
  assert.equal(s.counters?.accepted, 5);
  s = applyFrame(s, { event: "heartbeat", data: "{}" });
  assert.equal(s.counters?.accepted, 5);
}

// resync clears local overlays and moves the cursor to the head
{
  let s = applyFrame(initialLiveState(), { event: "hello", data: JSON.stringify({ cursor: "1" }) });
  s = applyFrame(s, rec("2", "r1", "SENDING"));
  s = applyFrame(s, { event: "resync", data: JSON.stringify({ cursor: "900" }) });
  assert.deepEqual(s.updates, {});
  assert.equal(s.cursor, "900");
}

// overlay: live status wins over an older row, a newer server row wins over a stale event
{
  const rows = [{ id: "r1", displayStatus: "SENDING", updatedAt: "2026-01-01T00:00:05Z" }, { id: "r2", displayStatus: "ACCEPTED", updatedAt: "2026-01-01T00:00:20Z" }];
  const updates = {
    r1: { displayStatus: "ACCEPTED" as const, attempt: 1, reason: null, at: "2026-01-01T00:00:10Z", eventId: "5" },
    r2: { displayStatus: "SENDING" as const, attempt: 1, reason: null, at: "2026-01-01T00:00:10Z", eventId: "6" },
  };
  const out = overlayRows(rows, updates);
  assert.equal(out[0].displayStatus, "ACCEPTED");
  assert.equal(out[1].displayStatus, "ACCEPTED");
}
// malformed frame does not throw
assert.doesNotThrow(() => applyFrame(initialLiveState(), { event: "recipient", data: "{not json" }));

// LATE arrival: an event with a lower id that was never seen IS applied; it never overwrites a newer event of the same recipient
{
  let s = applyFrame(initialLiveState(), { event: "hello", data: JSON.stringify({ cursor: "10" }) });
  s = applyFrame(s, rec("15", "r1", "ACCEPTED"));
  s = applyFrame(s, rec("13", "r2", "SENDING"));      // late, different recipient: applied
  assert.equal(s.updates.r2.displayStatus, "SENDING");
  assert.equal(s.cursor, "15");                        // cursor stays the highest id
  s = applyFrame(s, rec("12", "r1", "SENDING"));      // late, same recipient, older than what r1 shows: ignored
  assert.equal(s.updates.r1.displayStatus, "ACCEPTED");
  s = applyFrame(s, rec("13", "r2", "FAILED"));       // duplicate id: ignored
  assert.equal(s.updates.r2.displayStatus, "SENDING");
}

// unknown-outcome resolution: UNKNOWN -> ACCEPTED (resolved sent) converges, and a replayed UNKNOWN does not undo it
{
  let s = applyFrame(initialLiveState(), { event: "hello", data: JSON.stringify({ cursor: "1" }) });
  s = applyFrame(s, rec("2", "r1", "UNKNOWN"));
  s = applyFrame(s, rec("3", "r1", "ACCEPTED"));
  s = applyFrame(s, rec("2", "r1", "UNKNOWN"));
  assert.equal(s.updates.r1.displayStatus, "ACCEPTED");
}

// non-numeric ids are refused (never reach BigInt)
assert.doesNotThrow(() => applyFrame(initialLiveState(), rec("abc", "r1", "SENDING")));
assert.deepEqual(applyFrame(initialLiveState(), rec("abc", "r1", "SENDING")).updates, {});
console.log("campaignLive tests passed");
