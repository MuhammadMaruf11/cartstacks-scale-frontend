import test from "node:test";
import assert from "node:assert/strict";
import { clearAuthContextQueries } from "./authSessionState.ts";

function queryClientWith(keys) {
  const queries = new Map(keys.map((key) => [JSON.stringify(key), { queryKey: key }]));
  const data = new Map();
  return {
    queries,
    data,
    removeQueries({ predicate }) {
      for (const [id, query] of queries) if (predicate(query)) queries.delete(id);
    },
    setQueryData(key, value) { data.set(JSON.stringify(key), value); },
  };
}

test("admin login/logout cache invalidation preserves customer session and private data", () => {
  const client = queryClientWith([
    ["account", "profile"], ["account", "orders", 1], ["wishlist", "list", "customer-1"],
    ["auth-session", "admin"], ["admin", "me"], ["rbac", "me"],
  ]);
  clearAuthContextQueries(client, "admin");
  assert.ok(client.queries.has(JSON.stringify(["account", "profile"])));
  assert.ok(client.queries.has(JSON.stringify(["account", "orders", 1])));
  assert.ok(client.queries.has(JSON.stringify(["wishlist", "list", "customer-1"])));
  assert.ok(client.queries.has(JSON.stringify(["auth-session", "admin"])));
  assert.equal(client.data.get(JSON.stringify(["auth-session", "admin"])), null);
  assert.equal(client.queries.has(JSON.stringify(["admin", "me"])), false);
  assert.equal(client.queries.has(JSON.stringify(["rbac", "me"])), false);
});

test("customer login/logout cache invalidation preserves admin session and private state", () => {
  const client = queryClientWith([
    ["account", "profile"], ["account", "orders", 1], ["reviews", "mine", "customer-1", 1],
    ["auth-session", "admin"], ["rbac", "me"], ["admin", "me"],
  ]);
  clearAuthContextQueries(client, "customer");
  assert.ok(client.queries.has(JSON.stringify(["auth-session", "admin"])));
  assert.ok(client.queries.has(JSON.stringify(["rbac", "me"])));
  assert.ok(client.queries.has(JSON.stringify(["admin", "me"])));
  assert.ok(client.queries.has(JSON.stringify(["account", "profile"])));
  assert.equal(client.data.get(JSON.stringify(["account", "profile"])), null);
  assert.equal(client.queries.has(JSON.stringify(["account", "orders", 1])), false);
  assert.equal(client.queries.has(JSON.stringify(["reviews", "mine", "customer-1", 1])), false);
});

test("source no longer globally clears or removes every query on auth transitions", async () => {
  const { readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const root = process.cwd();
  const provider = readFileSync(join(root, "src/providers/ReactQueryProvider.tsx"), "utf8");
  const accountAuth = readFileSync(join(root, "src/hooks/useAccountAuth.ts"), "utf8");
  const adminLogin = readFileSync(join(root, "src/app/(auth)/login/_hooks/useLogin.ts"), "utf8");
  const adminLogout = readFileSync(join(root, "src/hooks/useLogout.ts"), "utf8");
  assert.doesNotMatch(provider + accountAuth + adminLogin + adminLogout, /queryClient\.clear\(\)|queryClient\.removeQueries\(\)/);
});
