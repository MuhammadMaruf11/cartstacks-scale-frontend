import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { configuredSocialUrl } from "./socialLinks.ts";

test("configured social URLs reject empty, malformed, unsafe, and placeholder values", () => {
  for (const value of [null, undefined, "", "  ", "#", "javascript:alert(1)", "not a url", "https://example.com/profile", "http://localhost/profile"]) {
    assert.equal(configuredSocialUrl(value), null);
  }
  assert.equal(configuredSocialUrl("https://instagram.com/store"), "https://instagram.com/store");
});

test("WhatsApp accepts a valid URL or phone number and rejects invalid values", () => {
  assert.equal(configuredSocialUrl("01712345678", true), "https://wa.me/01712345678");
  assert.equal(configuredSocialUrl("https://wa.me/8801712345678", true), "https://wa.me/8801712345678");
  assert.equal(configuredSocialUrl("123", true), null);
});

test("product details keeps the shared Share/Follows component and it renders only valid configured links", () => {
  const product = readFileSync(new URL("../app/(pages)/products/[slug]/_components/ProductRight.tsx", import.meta.url), "utf8");
  const share = readFileSync(new URL("../components/common/ShareButtons/index.tsx", import.meta.url), "utf8");
  assert.match(product, /<ShareButtons\s+share=/);
  assert.match(share, /configuredSocialUrl\(social\?\.\[key\]/);
  for (const network of ["facebook", "instagram", "twitter", "linkedin", "youtube", "reddit", "tiktok", "whatsapp", "telegram"]) {
    assert.match(share, new RegExp(`socialUrl\\("${network}"`));
  }
});
