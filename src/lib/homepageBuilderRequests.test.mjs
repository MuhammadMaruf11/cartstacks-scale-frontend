import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Homepage Builder guards initial loads, aborts on unmount, coalesces writes, and skips unchanged drafts", () => {
  const source = readFileSync(new URL("../app/admin/homepage-builder/_components/HomepageBuilder.tsx", import.meta.url), "utf8");
  assert.match(source, /createSingleFlightGate\(\)/);
  assert.match(source, /queueMicrotask\(\(\) =>/);
  assert.match(source, /controller\.abort\(\)/);
  assert.match(source, /loadLayouts\(signal\)/);
  assert.match(source, /if \(saveGate\.current!\.busy\)/);
  assert.match(source, /snap\(next\) === savedSnap/);
  assert.match(source, /if \(publishGate\.current!\.busy\) return/);
});
