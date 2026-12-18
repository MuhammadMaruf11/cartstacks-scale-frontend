import test from "node:test";
import assert from "node:assert/strict";
import { canManageHomepageLayout, loadPreviewForRole } from "./homepageLayoutAccess.ts";

test("only ADMIN and SUPER_ADMIN can access Homepage layout management", () => {
  assert.equal(canManageHomepageLayout("ADMIN"), true);
  assert.equal(canManageHomepageLayout("SUPER_ADMIN"), true);
  assert.equal(canManageHomepageLayout("STAFF"), false);
  assert.equal(canManageHomepageLayout("CUSTOMER"), false);
  assert.equal(canManageHomepageLayout(undefined), false);
});

test("STAFF is rejected before the protected preview loader is invoked", async () => {
  let calls = 0;
  const result = await loadPreviewForRole("STAFF", async () => { calls += 1; return "draft"; });
  assert.deepEqual(result, { state: "forbidden" });
  assert.equal(calls, 0);
});

for (const role of ["ADMIN", "SUPER_ADMIN"]) {
  test(`${role} can continue to the protected preview loader`, async () => {
    let calls = 0;
    const result = await loadPreviewForRole(role, async () => { calls += 1; return "draft"; });
    assert.deepEqual(result, { state: "ready", value: "draft" });
    assert.equal(calls, 1);
  });
}
