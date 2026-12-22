import test from "node:test";
import assert from "node:assert/strict";
import { filterSidebarByModuleState } from "./sidebarPermissions.ts";

test("explicit disabled or hidden modules hide only their navigation entries", () => {
  const items = [
    { name: "News", path: "/news", moduleId: "newsletter" },
    { name: "Orders", path: "/orders" },
  ];
  assert.deepEqual(
    filterSidebarByModuleState(items, { newsletter: { enabled: false, visible: true } }).map((item) => item.name),
    ["Orders"],
  );
  assert.deepEqual(
    filterSidebarByModuleState(items, { newsletter: { enabled: true, visible: false } }).map((item) => item.name),
    ["Orders"],
  );
});

test("missing registry entries preserve existing navigation and empty groups are removed", () => {
  const items = [
    { name: "Recovery", path: "/recovery", children: [
      { name: "News", path: "/news", moduleId: "newsletter" },
      { name: "Carts", path: "/carts", moduleId: "abandoned_carts" },
    ] },
    { name: "Orders", path: "/orders", moduleId: "unknown" },
  ];
  const result = filterSidebarByModuleState(items, { newsletter: { enabled: false, visible: true } });
  assert.deepEqual(result.map((item) => item.name), ["Recovery", "Orders"]);
  assert.deepEqual(result[0].children.map((item) => item.name), ["Carts"]);
  assert.deepEqual(filterSidebarByModuleState(items, { newsletter: { enabled: false, visible: false }, abandoned_carts: { enabled: false, visible: true } }).map((item) => item.name), ["Orders"]);
});

test("a missing modules map during bootstrap preserves existing navigation", () => {
  const items = [
    { name: "Abandoned Carts", path: "/admin/abandoned-carts", moduleId: "abandoned_carts" },
    { name: "Orders", path: "/admin/orders" },
  ];
  assert.deepEqual(filterSidebarByModuleState(items).map((item) => item.name), ["Abandoned Carts", "Orders"]);
});
