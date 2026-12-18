// Run with: npx tsx --test tests/p10/google-login.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { googleErrorMessage, googleStartUrl } from "../../src/lib/googleLogin.ts";

test("start URL targets the API and carries a safe returnTo", () => {
  assert.equal(googleStartUrl("https://api.example.com/", "/checkout"), "https://api.example.com/v1/auth/google/start?returnTo=%2Fcheckout");
  assert.equal(googleStartUrl("", undefined), "/v1/auth/google/start?returnTo=%2Faccount");
});

test("an open-redirect returnTo is replaced by the default", () => {
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com"]) {
    assert.match(googleStartUrl("", bad), /returnTo=%2Faccount$/);
  }
});

test("every backend error code has a readable message; unknown codes are generic and never echoed", () => {
  for (const c of ["cancelled", "not_configured", "invalid_state", "exchange_failed", "invalid_token", "email_unverified", "account_disabled", "account_not_eligible", "server_error"]) {
    assert.ok(googleErrorMessage(c));
  }
  assert.equal(googleErrorMessage(null), null);
  assert.equal(googleErrorMessage("link_required"), null); // handled by the password-link form, not an error banner
  assert.ok(!googleErrorMessage("<script>x</script>").includes("script"));
});
