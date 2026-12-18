// Plain-assert tests (run with: npx tsx src/lib/orderOffloading.test.ts); no test framework is installed.
import assert from "node:assert/strict";
import { canOffloadRemaining, canRestoreEntry, canRestorePackage, formatBytes, hasDownload, reasonLabel, resultHeadline, selectableForOffload, shortHash } from "./orderOffloading.ts";

assert.equal(canRestorePackage("EXPORTED"), false, "nothing was removed, nothing to restore");
assert.equal(canRestorePackage("OFFLOADED"), true);
assert.equal(canRestorePackage("PARTIALLY_RESTORED"), true);
assert.equal(canRestorePackage("RESTORED"), false, "duplicate restore is not even offered");
assert.equal(canRestorePackage("FAILED"), false);
assert.equal(canOffloadRemaining("EXPORTED"), true);
assert.equal(canOffloadRemaining("OFFLOADED"), false);
assert.equal(hasDownload("FAILED"), false);
assert.equal(hasDownload("EXPORTED"), true);
assert.equal(canRestoreEntry("OFFLOADED"), true);
assert.equal(canRestoreEntry("RESTORED"), false);
assert.equal(canRestoreEntry("PACKAGED"), false);

assert.equal(formatBytes(null), "—");
assert.equal(formatBytes(100), "1 KB");
assert.equal(formatBytes(2 * 1048576), "2.0 MB");
assert.equal(shortHash("a".repeat(64)), "aaaaaaaaaaaa…");
assert.equal(reasonLabel("ACTIVE_STATUS"), "Still active");
assert.equal(reasonLabel("SOMETHING_NEW"), "SOMETHING_NEW");

assert.deepEqual(selectableForOffload([{ id: "a", eligible: true }, { id: "b", eligible: false }], ["a", "b", "c"]), { ok: ["a"], blocked: ["b", "c"] });

assert.equal(resultHeadline("create", { status: "FAILED", sourceUntouched: true, error: "Boom." }).type, "error");
assert.match(resultHeadline("create", { status: "FAILED", sourceUntouched: true, error: "Boom." }).text, /not changed/);
assert.equal(resultHeadline("create", { status: "NONE", packageId: null }).type, "warning");
assert.equal(resultHeadline("create", { status: "OFFLOADED", packageId: "p", counts: { requested: 2, packaged: 2, offloaded: 2, skipped: 0, failed: 0 } }).type, "success");
assert.equal(resultHeadline("create", { status: "PARTIALLY_OFFLOADED", packageId: "p", counts: { requested: 2, packaged: 2, offloaded: 1, skipped: 1, failed: 0 } }).type, "warning");
assert.equal(resultHeadline("restore", { aborted: {} }).type, "error");
assert.equal(resultHeadline("restore", { counts: { requested: 2, restored: 2, skipped: 0, failed: 0 } }).type, "success");
assert.equal(resultHeadline("restore", { counts: { requested: 2, restored: 1, skipped: 0, failed: 1 } }).type, "warning");
assert.equal(resultHeadline("restore", { counts: { requested: 1, restored: 0, skipped: 0, failed: 1 } }).type, "error");
console.log("orderOffloading helpers: all assertions passed");

// PHASE 07B — storage banner
import { storageBanner } from "./orderOffloading.ts";
const okLoc = { writable: true };
assert.equal(storageBanner({ primary: okLoc, secondary: { configured: false, writable: false }, dualProtected: false, copiesPerPackage: 1, warning: "x" }).level, "danger");
assert.match(storageBanner({ primary: okLoc, secondary: { configured: false, writable: false }, dualProtected: false, copiesPerPackage: 1, warning: "x" }).text, /lost permanently/);
assert.equal(storageBanner({ primary: okLoc, secondary: { configured: true, writable: false }, dualProtected: false, copiesPerPackage: 2, warning: "x" }).level, "warning");
assert.equal(storageBanner({ primary: okLoc, secondary: { configured: true, writable: true }, dualProtected: true, copiesPerPackage: 2, warning: null }).level, "ok");
assert.equal(storageBanner(null).level, "warning", "unknown status is never reported as protected");
console.log("storage banner tests passed");

// PHASE 07C — space warnings
import { spaceWarnings } from "./orderOffloading.ts";
const loc = (o: object) => ({ writable: true, ...o });
const st = (p: object, s: object, configured = true) => ({ primary: loc(p), secondary: { configured, writable: configured, ...s }, dualProtected: configured, copiesPerPackage: configured ? 2 : 1, warning: null });
assert.deepEqual(spaceWarnings(st({ freeBytes: 9e9, spaceStatus: "ok", minFreeBytes: 2e8 }, { freeBytes: 9e9, spaceStatus: "ok", minFreeBytes: 2e8 })), []);
const low = spaceWarnings(st({ freeBytes: 9e9, spaceStatus: "ok" }, { freeBytes: 5e7, spaceStatus: "low", minFreeBytes: 2e8 }));
assert.equal(low.length, 1); assert.match(low[0], /Secondary archive: only .* free/); assert.match(low[0], /not affected/);
const unk = spaceWarnings(st({ freeBytes: null, spaceStatus: "unknown" }, { freeBytes: null, spaceStatus: "unknown" }));
assert.equal(unk.length, 2); assert.match(unk[0], /could not be checked/);
assert.deepEqual(spaceWarnings(st({ spaceStatus: "ok", freeBytes: 9e9 }, {}, false)), [], "an unconfigured secondary is not a space warning");
assert.deepEqual(spaceWarnings(null), []);
assert.equal(formatBytes(3 * 1073741824), "3.0 GB");
console.log("space warning tests passed");
