// Run with: node --test tests/p12c/print-templates.test.mjs
// PHASE 12CB - the template picker model (pure) and how it is wired into the print dialog and the print service.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRINT_TEMPLATES, PAPER_LABEL, CUSTOM_LABEL_LIMITS, templatesFor, templateInfo, defaultSelection, selectTemplate, selectionError, selectionBody, previewNote, PRINT_DESCRIPTION,
} from "../../src/lib/printDocuments.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("templates: four templates, grouped per document type, every default paper is one of its papers", () => {
  assert.deepEqual(PRINT_TEMPLATES.map((t) => t.id), ["STANDARD_INVOICE", "MARKETPLACE_SUMMARY", "PACKING_CHECKLIST", "COURIER_LABEL"]);
  assert.deepEqual(templatesFor("INVOICE").map((t) => t.id), ["STANDARD_INVOICE", "MARKETPLACE_SUMMARY"]);
  assert.deepEqual(templatesFor("PICKING_LIST").map((t) => t.id), ["PACKING_CHECKLIST"]);
  assert.deepEqual(templatesFor("SHIPPING_LABEL").map((t) => t.id), ["COURIER_LABEL"]);
  for (const t of PRINT_TEMPLATES) {
    assert.ok(t.papers.includes(t.defaultPaper));
    for (const p of t.papers) assert.ok(PAPER_LABEL[p], p);
  }
  for (const k of Object.keys(PRINT_DESCRIPTION)) assert.ok(templatesFor(k).length > 0);
});

test("papers: A4 / A5 for the summary and the checklist, label sizes + thermal + custom for the label", () => {
  assert.deepEqual(templateInfo("MARKETPLACE_SUMMARY").papers, ["A4", "A5"]);
  assert.deepEqual(templateInfo("PACKING_CHECKLIST").papers, ["A4", "A5"]);
  assert.deepEqual(templateInfo("COURIER_LABEL").papers, ["LABEL_4X6", "LABEL_100X150", "A6", "THERMAL_80", "THERMAL_58", "CUSTOM"]);
  assert.deepEqual(templateInfo("STANDARD_INVOICE").papers, ["A4"]);
});

test("selection: defaults per type; choosing a template resets the paper to ITS default (never carries a foreign paper over)", () => {
  assert.deepEqual(defaultSelection("INVOICE"), { templateId: "STANDARD_INVOICE", paper: "A4" });
  assert.deepEqual(defaultSelection("SHIPPING_LABEL"), { templateId: "COURIER_LABEL", paper: "LABEL_4X6" });
  assert.deepEqual(selectTemplate("INVOICE", "MARKETPLACE_SUMMARY"), { templateId: "MARKETPLACE_SUMMARY", paper: "A4" });
  assert.deepEqual(selectTemplate("INVOICE", "COURIER_LABEL"), { templateId: "STANDARD_INVOICE", paper: "A4" }); // wrong type -> the type's first template
});

test("selection: validation mirrors the server (paper must belong to the template, custom size within bounds)", () => {
  assert.equal(selectionError({ templateId: "MARKETPLACE_SUMMARY", paper: "A5" }), null);
  assert.match(selectionError({ templateId: "STANDARD_INVOICE", paper: "A5" }), /not available/);
  assert.match(selectionError({ templateId: "PACKING_CHECKLIST", paper: "LABEL_4X6" }), /not available/);
  const L = CUSTOM_LABEL_LIMITS;
  assert.equal(selectionError({ templateId: "COURIER_LABEL", paper: "CUSTOM", customWidthMm: 80, customHeightMm: 120 }), null);
  for (const [w, h] of [[L.minWidthMm - 1, 100], [L.maxWidthMm + 1, 100], [80, L.minHeightMm - 1], [80, L.maxHeightMm + 1], [undefined, 100]]) {
    assert.match(selectionError({ templateId: "COURIER_LABEL", paper: "CUSTOM", customWidthMm: w, customHeightMm: h }), /Custom size/);
  }
});

test("selection: the request body carries the custom size only for CUSTOM", () => {
  assert.deepEqual(selectionBody({ templateId: "COURIER_LABEL", paper: "THERMAL_80", customWidthMm: 99 }), { templateId: "COURIER_LABEL", paper: "THERMAL_80" });
  assert.deepEqual(selectionBody({ templateId: "COURIER_LABEL", paper: "CUSTOM", customWidthMm: 60, customHeightMm: 90 }), { templateId: "COURIER_LABEL", paper: "CUSTOM", customWidthMm: 60, customHeightMm: 90 });
});

test("preview note says how many orders are shown and skipped", () => {
  assert.equal(previewNote({ previewedCount: 1, selectedCount: 1, skippedCount: 0 }), "Previewing 1 order.");
  assert.equal(previewNote({ previewedCount: 10, selectedCount: 14, skippedCount: 2 }), "Previewing 10 of 14 selected orders; 2 skipped.");
});

test("wiring: the dialog offers template + paper + custom size, previews through the server and prints with the same selection", () => {
  const m = read("src/components/admin/print/PrintDocumentModal.tsx");
  assert.match(m, /data-testid="print-template-picker"/);
  assert.match(m, /printService\.preview\(documentType, ids, selection\)/);
  assert.match(m, /printService\.printDocuments\(documentType, ids, selection\)/);
  assert.match(m, /!!selErr/); // Print is disabled while the selection is invalid
  assert.match(m, /dropPreview\(\)/); // a changed selection removes the stale preview
  assert.match(m, /URL\.revokeObjectURL/);
  assert.match(m, /<iframe title="Document preview"/);
  assert.match(m, /Nothing has been printed or saved yet/);
  const s = read("src/services/printService.ts");
  assert.match(s, /endpoints\.print\.preview/);
  assert.match(s, /\.\.\.\(selection \? selectionBody\(selection\) : \{\}\)/);
  const e = read("src/lib/endpoints.ts");
  assert.match(e, /preview: "\/v1\/print\/preview"/);
  assert.match(e, /templates: "\/v1\/print\/templates"/);
});
