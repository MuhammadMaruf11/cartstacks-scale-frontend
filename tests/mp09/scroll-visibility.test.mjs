// Mini Phase 09 - pure scroll-visibility logic. Run: node --test tests/mp09/scroll-visibility.test.mjs
// [EXECUTED] src/lib/scrollVisibility.ts (pure, no DOM) run under node. Real scrolling in a browser is covered by
// tests/mp09/mp09.browser.test.mjs (headless Chromium).
import test from "node:test";
import assert from "node:assert/strict";

const { nextScrollVisibility: step, initialScrollVisibility: init, DEFAULT_SCROLL_VISIBILITY: CFG } = await import("../../src/lib/scrollVisibility.ts");
const VH = 800;
const MAX = 6000;
const at = (y, maxY = MAX) => ({ y, maxY, viewportH: VH });
// Feed a list of absolute scroll offsets; returns the visibility after each one.
const run = (ys, { start = 0, maxY = MAX } = {}) => {
  let s = init(start);
  return ys.map((y) => (s = step(s, at(y, maxY))).visible);
};

test("[EXECUTED] starts visible; defaults are sane", () => {
  assert.equal(init(0).visible, true);
  assert.ok(CFG.threshold >= 8 && CFG.threshold <= 24, "threshold is a small, sensible px value");
});

test("[EXECUTED] scrolling down hides, scrolling up shows", () => {
  assert.deepEqual(run([100, 140, 200, 260]), [false, false, false, false], "first 100px swipe past the top zone hides");
  assert.deepEqual(run([100, 104, 108], { start: 100 }), [true, true, true], "4px steps stay below the threshold until they add up");
  // down then up
  assert.deepEqual(run([300, 340, 400, 380, 360, 340]), [false, false, false, true, true, true]);
});

test("[EXECUTED] top of page keeps it visible, even right after hiding", () => {
  const v = run([200, 260, 120, 60, 16, 0]);
  assert.equal(v[1], false);
  assert.deepEqual(v.slice(-2), [true, true]);
  // within topOffset is always visible regardless of direction
  assert.deepEqual(run([5, 10, 15, 16]), [true, true, true, true]);
  // 17px (just past the top zone) + 12px of downward travel hides
  assert.equal(run([17, 40])[1], false);
});

test("[EXECUTED] tiny movements are ignored (threshold)", () => {
  const t = CFG.threshold;
  // 100 steps of +1px that never accumulate to one threshold per same-direction run, mixed with -1
  const jitter = [];
  let y = 500;
  for (let i = 0; i < 100; i++) jitter.push((y += i % 2 ? -(t - 2) : t - 2)); // zig-zag just below threshold
  assert.ok(run(jitter, { start: 500 }).every(Boolean), "sub-threshold zig-zag never hides");
  // exactly below threshold in one direction: still visible; reaching it: hidden
  assert.deepEqual(run([500, 500 + t - 1], { start: 500 }), [true, true]);
  assert.deepEqual(run([500, 500 + t], { start: 500 }), [true, false]);
  // slow continuous drift down (1px at a time) accumulates and hides after `t` px
  const drift = Array.from({ length: t + 3 }, (_, i) => 500 + i + 1);
  const out = run(drift, { start: 500 });
  assert.equal(out[t - 2], true);
  assert.equal(out[t - 1], false);
});

test("[EXECUTED] rapid direction changes: needs a full threshold in the NEW direction", () => {
  const t = CFG.threshold;
  let s = init(1000);
  s = step(s, at(1000 + t + 5)); // hide
  assert.equal(s.visible, false);
  // alternate small up/down moves below threshold: stays hidden (no flicker)
  let y = 1000 + t + 5;
  for (let i = 0; i < 40; i++) {
    y += i % 2 ? t - 3 : -(t - 3);
    s = step(s, at(y));
    assert.equal(s.visible, false, `still hidden at step ${i}`);
  }
  // a real upward swipe shows it exactly once
  s = step(s, at(y - t));
  assert.equal(s.visible, true);
  // and a counter-swipe needs a full threshold again
  const y2 = y - t;
  assert.equal(step(s, at(y2 + t - 1)).visible, true);
  assert.equal(step(s, at(y2 + t)).visible, false);
});

test("[EXECUTED] flips only when state actually changes; unchanged input returns the same object", () => {
  let s = init(300);
  const same = step(s, at(300));
  assert.equal(same, s, "delta 0 -> identical state object");
  s = step(s, at(300 + CFG.threshold));
  assert.equal(s.visible, false);
  const n = step(s, at(300 + CFG.threshold)); // no movement
  assert.equal(n, s);
});

test("[EXECUTED] iOS rubber-band over/under-scroll does not cause flips", () => {
  // at the very top: negative y is clamped to 0 -> visible
  assert.equal(step(init(0), at(-40)).visible, true);
  // hidden near the bottom; bounce past the end (y > maxY) then back is clamped -> no direction change
  let s = init(MAX - 300);
  s = step(s, at(MAX - 200)); // down: hide
  assert.equal(s.visible, false);
  s = step(s, at(MAX));
  s = step(s, at(MAX + 60)); // overscroll, clamped to MAX
  assert.equal(s.visible, false);
  s = step(s, at(MAX + 10)); // bounce back, still clamped to MAX
  assert.equal(s.visible, false, "bounce at the bottom must not show the nav");
});

test("[EXECUTED] short / barely-scrollable pages always show the nav", () => {
  assert.ok(run([0, 10, 30, 50], { maxY: 0 }).every(Boolean), "not scrollable");
  assert.ok(run([20, 40, 60], { maxY: CFG.minScrollRange - 1 }).every(Boolean), "scroll range below minScrollRange");
  assert.equal(run([100, 200], { maxY: CFG.minScrollRange + 400 })[1], false, "a normal page hides");
  // page shrinks while hidden (e.g. content collapses): becomes visible again
  let s = init(500);
  s = step(s, at(560));
  assert.equal(s.visible, false);
  assert.equal(step(s, at(20, 40)).visible, true);
});

test("[EXECUTED] huge programmatic jumps (restore / anchor / back-to-top) show the nav instead of hiding it", () => {
  const big = Math.ceil(VH * CFG.jumpFactor) + 50;
  let s = init(100);
  s = step(s, at(100 + big));
  assert.equal(s.visible, true, "a jump is not a swipe");
  assert.equal(s.travel, 0);
  // jump while hidden also resets to visible
  s = step(s, at(100 + big + 40));
  assert.equal(s.visible, false);
  s = step(s, at(100 + big + 40 + big));
  assert.equal(s.visible, true);
  // a fast but plausible fling (below the jump size) still hides
  assert.equal(step(init(1000), at(1000 + 300)).visible, false);
});

test("[EXECUTED] stop scrolling = state retained (no timers, no decay)", () => {
  let s = init(400);
  s = step(s, at(460));
  assert.equal(s.visible, false);
  for (let i = 0; i < 50; i++) s = step(s, at(460)); // 'scroll' events with no movement
  assert.equal(s.visible, false);
  s = step(s, at(430));
  assert.equal(s.visible, true);
  for (let i = 0; i < 50; i++) s = step(s, at(430));
  assert.equal(s.visible, true);
});

test("[EXECUTED] custom config is honoured", () => {
  const cfg = { threshold: 40, topOffset: 0, minScrollRange: 0, jumpFactor: 10 };
  let s = init(100);
  s = step(s, at(130), cfg);
  assert.equal(s.visible, true);
  s = step(s, at(141), cfg);
  assert.equal(s.visible, false);
  assert.equal(step(init(1), at(0), cfg).visible, true);
});
