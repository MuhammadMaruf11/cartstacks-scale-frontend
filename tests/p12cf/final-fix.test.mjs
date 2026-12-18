// Run with: node --test tests/p12cf/final-fix.test.mjs
// 12CF-Final (frontend side): offloaded invoices are not hidden, server-redacted errors flow through unchanged, the preview type knows
// where the seller identity came from.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sendResultsCsv, problemLabel, sendHeadline, summarise } from "../../src/lib/invoiceSend.ts";
import { PROBLEM_LABEL } from "../../src/lib/invoiceExport.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("offloaded: Invoice Management and the All Orders selection never filter out or disable offloaded orders / invoices on the client", () => {
  for (const f of ["src/app/admin/sales/_components/InvoiceComp/index.tsx", "src/app/admin/sales/_components/OrderComp/index.tsx", "src/components/admin/invoice-send/InvoiceSendModal.tsx", "src/components/admin/invoice-export/InvoiceExportModal.tsx", "src/lib/invoiceExport.ts", "src/lib/invoiceSend.ts"]) {
    assert.ok(!/offloadedAt/.test(strip(read(f))), `${f} must not decide offloaded eligibility (the server's shared rule does, and reports a reason per record)`);
  }
});

test("offloaded: the server's reason is what the user sees (label for the code stays readable, reason text is passed through)", () => {
  assert.equal(problemLabel("ORDER_OFFLOADED"), "Order offloaded");
  assert.ok(PROBLEM_LABEL.ORDER_OFFLOADED);
  const csv = sendResultsCsv([{ id: "1", orderId: "1", orderNumber: "BK-1", invoiceId: null, invoiceNumber: null, outcome: "SKIPPED", code: "ORDER_OFFLOADED", reason: "The order is offloaded and this invoice has no frozen snapshot (it predates snapshots), so its items are only in the archive package; restore the order first", recipient: null, deliveryId: null, attempts: 0, retryable: false, issuedNow: false, sentAt: null }]);
  assert.match(csv, /ORDER_OFFLOADED/);
  assert.match(csv, /no frozen snapshot/);
});

test("privacy: results already redacted by the server reach the screen and the CSV unchanged; the client never adds an address of its own", () => {
  const row = { id: "1", orderId: "1", orderNumber: "BK-1", invoiceId: "i1", invoiceNumber: "INV-1", outcome: "FAILED", code: "SMTP_550", reason: "Recipient address rejected: <[redacted-email]>", recipient: "r***@example.com", deliveryId: "d1", attempts: 1, retryable: false, issuedNow: false, sentAt: null };
  const csv = sendResultsCsv([row]);
  assert.match(csv, /\[redacted-email\]/);
  assert.match(csv, /r\*\*\*@example\.com/);
  assert.ok(!/[A-Za-z0-9._%+-]{2,}@example\.com/.test(csv.replace(/\*\*\*@example\.com/g, "")));
  assert.equal(sendHeadline(summarise([row])), "1 failed");
  // the modal and the list badge render the server's text and nothing else
  const modal = read("src/components/admin/invoice-send/InvoiceSendModal.tsx");
  assert.ok(!/customerEmail/.test(modal));
});

test("seller identity: the preview type carries where the seller came from, and the preview renders only view.seller (no second source)", () => {
  assert.match(read("src/lib/invoiceList.ts"), /sellerSource\?: "SNAPSHOT" \| "LIVE_LEGACY"/);
  const tpl = strip(read("src/app/admin/sales/_components/InvoiceComp/InvoiceTemplate.tsx"));
  assert.match(tpl, /const seller = view\.seller/);
  assert.ok(!/endpoints\.seller|useInvoiceBusiness|invoiceBusinessService|getInvoiceBusiness|business-settings/.test(tpl), "the preview does not read the live business settings");
});
