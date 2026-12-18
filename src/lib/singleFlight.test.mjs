import test from "node:test";
import assert from "node:assert/strict";
import { createSingleFlightGate } from "./singleFlight.ts";

test("overlapping Homepage Builder load calls share one request", async () => {
  const gate = createSingleFlightGate();
  let calls = 0;
  let release;
  const work = () => {
    calls += 1;
    return new Promise((resolve) => { release = resolve; });
  };
  const first = gate.run(work);
  const second = gate.run(work);
  assert.equal(first, second);
  assert.equal(calls, 0);
  await Promise.resolve();
  assert.equal(calls, 1);
  release("loaded");
  assert.equal(await first, "loaded");
  assert.equal(gate.busy, false);
});

test("a failed Homepage Builder request releases the gate for a controlled retry", async () => {
  const gate = createSingleFlightGate();
  await assert.rejects(gate.run(async () => { throw new Error("offline"); }), /offline/);
  assert.equal(gate.busy, false);
  assert.equal(await gate.run(async () => "retry succeeded"), "retry succeeded");
});
