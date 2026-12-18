// Run with: node --test tests/p12c/invoice-business-print.test.mjs   (Node 22+: types are stripped natively)
// PHASE 12C-A-F2 - business identity on the invoice + print isolation.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { invoiceMetaLines, invoiceBusinessLines, invoiceDateText } from "../../src/lib/invoiceList.ts";
import { norm, callArgs, stripComments } from "../_lib/source.mjs";
import { buildInvoiceBusinessPayload, INVOICE_BUSINESS_LIMITS } from "../../src/lib/invoiceBusiness.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const view = (over = {}) => ({
  invoiceNumber: "INV-202611-AB12C", orderNumber: "BK-1001", externalOrderNumber: null, platform: { name: "Bikubuy", orderId: "BK-1001" },
  issuedAt: "2026-11-24T10:30:00Z", payment: { method: "Cash on delivery", status: "UNPAID", statusLabel: "Unpaid" }, courier: { name: null, trackingNumber: null }, ...over,
});

test("meta lines: same text / order as the PDF header, optional lines absent when there is no data", () => {
  assert.deepEqual(invoiceMetaLines(view()), [
    "Invoice No: INV-202611-AB12C", "Order No: BK-1001", "Platform: Bikubuy", "Platform Order Ref: BK-1001",
    "Date: 24 Nov 2026 (16:30)", "Payment Method: Cash on delivery", "Payment Status: Unpaid",
  ]);
  const full = invoiceMetaLines(view({ externalOrderNumber: "EXT-9", courier: { name: "Pathao", trackingNumber: "T1" } }));
  assert.ok(full.includes("External Order No: EXT-9") && full.includes("Courier: Pathao") && full.includes("Tracking: T1"));
  assert.equal(invoiceDateText("2026-11-24T20:30:00Z"), "25 Nov 2026 (02:30)"); // pinned to Asia/Dhaka, not the viewer's timezone
});

test("business lines: legal name, every address line, Mobile / Email / Web, bold registrations, Sold By - nothing invented", () => {
  const seller = { name: "Bikubuy Ltd", legalName: "Bikubuy Trading Limited", addressLines: ["L1", "L2"], phone: "017", email: "a@b.co", website: "bikubuy.com",
    registrations: [{ key: "bin", label: "BIN", value: "001" }, { key: "tin", label: "TIN", value: "002" }] };
  assert.deepEqual(invoiceBusinessLines(seller, "Gear").map((l) => l.text), [
    "Bikubuy Trading Limited", "L1", "L2", "Mobile: 017", "Email: a@b.co", "Web: bikubuy.com", "BIN: 001", "TIN: 002", "Sold By: Gear",
  ]);
  assert.deepEqual(invoiceBusinessLines(seller, null).at(-1), { text: "Sold By: Bikubuy Ltd" });
  assert.deepEqual(invoiceBusinessLines({ name: "Bikubuy", addressLines: [], phone: null, email: null }, null).map((l) => l.text), ["Sold By: Bikubuy"]);
  assert.equal(invoiceBusinessLines(null, null).at(-1).text, "Sold By: Store");
});

test("settings payload: trimmed, empty fields dropped (= use fallback), address lines cleaned, showLogo always boolean", () => {
  const p = buildInvoiceBusinessPayload({ businessName: "  Bikubuy ", legalName: "", phone: undefined, address: " A \n\n B \r\n", bin: " 001 ", showLogo: undefined, junk: "x" });
  assert.deepEqual(p, { businessName: "Bikubuy", address: "A\nB", bin: "001", showLogo: true });
  assert.equal(buildInvoiceBusinessPayload({ showLogo: false }).showLogo, false);
  assert.ok(Object.keys(buildInvoiceBusinessPayload({})).length > 0, "the save endpoint rejects an empty object");
  assert.equal(INVOICE_BUSINESS_LIMITS.addressLines, 8);
});

test("print CSS: only the invoice prints, A4, header row repeats, rows and totals do not split", () => {
  const css = read("src/app/admin/sales/_components/InvoiceComp/invoice-print.css");
  assert.match(css, /@page\s*\{\s*size:\s*A4/);
  assert.match(css, /html\.printing-invoice body > \*:not\(#invoice-print-root\)\s*\{\s*display:\s*none\s*!important/);
  assert.match(css, /#invoice-print-root\s*\{\s*display:\s*none;/); // invisible on screen
  assert.match(css, /\.inv-items thead\s*\{\s*display:\s*table-header-group/);
  assert.match(css, /\.inv-items tfoot\s*\{\s*display:\s*table-row-group/);
  assert.match(css, /\.inv-items tr\s*\{\s*break-inside:\s*avoid/);
  assert.match(css, /\.inv-totals\s*\{[^}]*break-inside:\s*avoid/);
  assert.match(css, /\.inv-logo\s*\{[^}]*max-width:\s*150pt;[^}]*max-height:\s*56pt;[^}]*object-fit:\s*contain/); // same box as the PDF
  assert.match(css, /overflow-wrap:\s*anywhere/); // long addresses / tokens wrap
  assert.match(css, /--font-bengali/);
  assert.doesNotMatch(css, /@media print\s*\{[^}]*body\s*\{\s*display:\s*none/); // never hide the whole body
});

test("direct print: (12CC) the Invoice Management preview / print use the server PDF; the isolated-copy printer is still correct for its own files", () => {
  const comp = stripComments(read("src/app/admin/sales/_components/InvoiceComp/index.tsx"));
  // 12CC: one renderer for every invoice document, so preview, download and print show the same PDF as the bulk export.
  // Layout-independent: look at the actual ARGUMENTS of every singleExport(...) call, not at how Prettier wrapped them.
  const calls = callArgs(comp, "singleExport");
  const formatsUsed = calls.map((a) => a[a.length - 1]);
  assert.ok(formatsUsed.includes('"PRINT"'), "a Print action goes through singleExport(..., \"PRINT\")");
  assert.ok(formatsUsed.includes('"COMBINED_PDF"'), "a Download action goes through singleExport(..., \"COMBINED_PDF\")");
  // ...and singleExport itself fetches the server PDF and hands a PRINT blob to the print helper (never a client-rendered copy)
  assert.match(norm(comp), /invoiceExportService\.download\(buildExportRequest\(\{[^}]*source: "INVOICES"/);
  assert.match(norm(comp), /if \(format === "PRINT"\) printPdfBlob\(out\.blob\)/);
  assert.doesNotMatch(comp, /window\.print\(\)/);
  assert.doesNotMatch(comp, /<InvoicePrintRoot/);
  const lib = read("src/lib/invoicePrint.ts");
  assert.match(lib, /classList\.add\(PRINTING_CLASS\)/);
  assert.match(lib, /addEventListener\("afterprint", cleanup\)/);
  assert.match(lib, /classList\.remove\(PRINTING_CLASS\)/);
  const root = read("src/app/admin/sales/_components/InvoiceComp/InvoicePrintRoot.tsx");
  assert.match(root, /createPortal\(/);
  assert.match(root, /document\.body/);
});

test("admin shell does not clip or print its chrome", () => {
  assert.match(read("src/app/admin/AdminShell.tsx"), /print:overflow-visible/);
  assert.match(read("src/app/admin/_components/common/AdminSidebar.tsx"), /print:hidden/);
  assert.match(read("src/app/admin/_components/common/AdminNavbar.tsx"), /print:hidden/);
});

test("preview and print copy are the SAME component; the logo comes from the server's view (the URL the PDF fetches)", () => {
  const tpl = read("src/app/admin/sales/_components/InvoiceComp/InvoiceTemplate.tsx");
  assert.match(tpl, /seller\?\.logoUrl/);
  assert.match(tpl, /invoice-print\.css/);
  assert.match(tpl, /<thead>/);
  assert.doesNotMatch(tpl, /className="[^"]*\b(?:flex|grid|text-sm|p-8)\b/); // no Tailwind: the printed document does not depend on the admin theme
});

test("settings page reuses the existing key/value settings hooks and the shared upload field", () => {
  const comp = read("src/app/admin/settings/(site-settings)/invoice-business/_components/InvoiceBusinessComp.tsx");
  assert.match(comp, /useSiteSetting\(INVOICE_BUSINESS_SETTING_KEY\)/);
  assert.match(comp, /useSaveSiteSetting\(INVOICE_BUSINESS_SETTING_KEY\)/);
  assert.match(read("src/app/admin/settings/(site-settings)/invoice-business/_components/InvoiceBusinessForm.tsx"), /LogoUploadField/);
  assert.match(read("src/app/admin/_components/constant/adminSidebarData.tsx"), /\/admin\/settings\/invoice-business/);
});
