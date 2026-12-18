// Run from the frontend root: node --experimental-strip-types tests/backups/save-blob.test.mjs
import assert from "node:assert/strict";
import { saveBlob, blobErrorBody, REVOKE_DELAY_MS } from "../../src/lib/saveBlob.ts";

function harness({ failClick = false } = {}) {
  const log = [];
  const timers = [];
  const link = { href: "", download: "", click() { log.push("click"); if (failClick) throw new Error("blocked"); }, remove() { log.push("remove"); } };
  return {
    log, timers, link,
    env: {
      createObjectURL: () => { log.push("create"); return "blob:x"; },
      revokeObjectURL: (u) => log.push(`revoke:${u}`),
      createLink: () => link,
      append: () => log.push("append"),
      setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    },
  };
}

// 1. the URL is NOT revoked synchronously after click: only after the delay timer fires
{
  const h = harness();
  saveBlob(new Blob(["x"]), "bikubuy-manual-1.dump", h.env);
  assert.deepEqual(h.log, ["create", "append", "click", "remove"], "no revoke before the timer");
  assert.equal(h.link.href, "blob:x");
  assert.equal(h.link.download, "bikubuy-manual-1.dump");
  assert.equal(h.timers.length, 1);
  assert.equal(h.timers[0].ms, REVOKE_DELAY_MS);
  assert.ok(REVOKE_DELAY_MS >= 30_000, "long enough for the browser to start (and large files to open)");
  h.timers[0].fn();
  assert.equal(h.log.at(-1), "revoke:blob:x");
}

// 2. if the click throws, the URL is revoked immediately (no leak) and the error is rethrown
{
  const h = harness({ failClick: true });
  assert.throws(() => saveBlob(new Blob(["x"]), "f.dump", h.env), /blocked/);
  assert.ok(h.log.includes("revoke:blob:x"));
  assert.equal(h.timers.length, 0);
}

// 3. blob error bodies are decoded so the real server message can be shown
{
  const body = { statusCode: 404, message: "The backup file is no longer on disk" };
  const blob = new Blob([JSON.stringify(body)], { type: "application/json" });
  assert.deepEqual(await blobErrorBody({ response: { data: blob } }), body);
  assert.equal(await blobErrorBody({ response: { data: new Blob(["<html>"]) } }), undefined, "non-JSON body: fall back");
  assert.deepEqual(await blobErrorBody({ response: { data: { message: "x" } } }), { message: "x" }, "non-blob passes through");
  assert.equal(await blobErrorBody(new Error("network")), undefined);
}

console.log("save-blob tests passed");
