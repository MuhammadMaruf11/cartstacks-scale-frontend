import { bodyForSend, emptyDrafts, isBlank, setDraft, htmlToText } from "./campaignDrafts";

// Plain-assert tests (run with: npx tsx <this file>); no test framework is installed in the frontend.
import assert from "node:assert/strict";

let d = emptyDrafts();
d = setDraft(d, "EMAIL", "<p>Hello <b>world</b></p>");
d = setDraft(d, "SMS", "Sale today");
assert.equal(d.EMAIL, "<p>Hello <b>world</b></p>", "switching channels must not touch the email draft");
assert.equal(bodyForSend("SMS", d), "Sale today");
assert.equal(bodyForSend("WHATSAPP", d), "", "WhatsApp has its own (empty) draft");

// stale React state vs the editor's live value: the live value wins
assert.equal(bodyForSend("EMAIL", d, "<p>Hello <b>world</b> latest</p>"), "<p>Hello <b>world</b> latest</p>");
assert.equal(bodyForSend("EMAIL", d, null), "<p>Hello <b>world</b></p>");
assert.equal(bodyForSend("EMAIL", d, undefined), "<p>Hello <b>world</b></p>");

assert.equal(setDraft(d, "SMS", "Sale today"), d, "no-op update keeps identity (no re-render)");
assert.ok(isBlank("EMAIL", "<p><br></p>"));
assert.ok(isBlank("EMAIL", "<p>&nbsp;</p>"));
assert.ok(!isBlank("EMAIL", '<p><img src="https://x/y.png"></p>'));
assert.ok(isBlank("SMS", " "));
assert.equal(htmlToText("<p>a&nbsp;b</p><p>c</p>"), "a b\nc");
console.log("campaignDrafts: all assertions passed");
