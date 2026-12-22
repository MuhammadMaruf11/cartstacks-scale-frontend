import test from "node:test";
import assert from "node:assert/strict";
import { apiErrorMessage, apiRequestId } from "./apiError.ts";

test("preserves useful business errors and adds a safe request reference", () => {
  const error = { response: { status: 409, data: { message: "Order cannot be changed" }, headers: { "x-request-id": "req_12345678" } } };
  assert.equal(apiErrorMessage(error, "Fallback"), "Order cannot be changed (Support reference: req_12345678)");
});

test("unexpected server details are replaced with a fallback while the request reference is retained", () => {
  const error = { response: { status: 500, data: { message: "password=secret stack trace" }, headers: { "x-request-id": "req_12345678" } } };
  assert.equal(apiErrorMessage(error, "Request failed"), "Request failed (Support reference: req_12345678)");
});

test("rejects unsafe or malformed request references", () => {
  assert.equal(apiRequestId({ response: { headers: { "x-request-id": "<secret>" } } }), undefined);
  assert.equal(apiErrorMessage({ response: { status: 503, headers: { "x-request-id": "bad" } } }, "Unavailable"), "Unavailable");
});
