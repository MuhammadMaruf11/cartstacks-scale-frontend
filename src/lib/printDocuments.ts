// PHASE 12C-A - pure helpers for printing order documents (no React, no network) so they can be unit-tested.
// The backend decides what can be printed and enforces orders.print on every route; this only shapes what is SHOWN.

export const PRINT_DOCUMENT_TYPES = ["INVOICE", "PICKING_LIST", "SHIPPING_LABEL"] as const;
export type PrintDocumentType = (typeof PRINT_DOCUMENT_TYPES)[number];

/**
 * The document types the "Print documents" menus may offer. Picking lists and shipping labels need only orders.print (the
 * caller already has it to see the menu); INVOICE additionally needs invoices.print. Mirrors PrintController on the server.
 */
export function printDocumentTypesFor(canPrintInvoices: boolean): PrintDocumentType[] {
  return PRINT_DOCUMENT_TYPES.filter((t) => t !== "INVOICE" || canPrintInvoices);
}

/** One request prints at most this many orders (matches the backend and every other bulk order action). */
export const PRINT_MAX_ORDERS = 50;

export const PRINT_LABEL: Record<PrintDocumentType, string> = {
  INVOICE: "Invoices",
  PICKING_LIST: "Picking checklist",
  SHIPPING_LABEL: "Shipping labels",
};

export const PRINT_DESCRIPTION: Record<PrintDocumentType, string> = {
  INVOICE: "One document per order, from the issued invoice (choose the layout below). An order that is confirmed but has no invoice yet gets one when you print, exactly as opening its invoice does; a preview never issues anything.",
  PICKING_LIST: "One consolidated packing checklist for the whole selection: identical products grouped by SKU and variation, the total quantity to pack and every order that needs it. For Confirmed, Processing and Ready to ship orders.",
  SHIPPING_LABEL: "One label per order with the real tracking / order barcode, QR code, recipient, sender and the amount to collect. For Confirmed to Shipped orders.",
};

// PHASE 12CB - templates. A document TYPE says what is printed, a TEMPLATE says how it looks. This mirrors the server's registry
// (backend: templates/print-templates.util.ts); the server validates every choice again, so a stale copy here can only offer an
// option the server then refuses with a clear message - it can never print something unchosen.
export type PaperId = "A4" | "A5" | "LABEL_4X6" | "LABEL_100X150" | "A6" | "THERMAL_80" | "THERMAL_58" | "CUSTOM";
export type PrintTemplateId = "STANDARD_INVOICE" | "MARKETPLACE_SUMMARY" | "PACKING_CHECKLIST" | "COURIER_LABEL";

export interface PrintTemplateInfo {
  id: PrintTemplateId;
  documentType: PrintDocumentType;
  label: string;
  description: string;
  papers: PaperId[];
  defaultPaper: PaperId;
}

export const PRINT_TEMPLATES: PrintTemplateInfo[] = [
  { id: "STANDARD_INVOICE", documentType: "INVOICE", label: "Standard sales invoice", description: "Branded customer invoice, the same document as the invoice download: business identity, customer and delivery details, items, totals, paid / due and amount in words.", papers: ["A4"], defaultPaper: "A4" },
  { id: "MARKETPLACE_SUMMARY", documentType: "INVOICE", label: "Marketplace purchase summary", description: "Seller-centre style summary: order and invoice ids, deliver-to and bill-to, ordered items with SKUs, paid price, price and item total, then subtotal, shipping, voucher and total.", papers: ["A4", "A5"], defaultPaper: "A4" },
  { id: "PACKING_CHECKLIST", documentType: "PICKING_LIST", label: "Packing checklist", description: "SKU, product image, product, order numbers and quantity - one consolidated list for every selected order.", papers: ["A4", "A5"], defaultPaper: "A4" },
  { id: "COURIER_LABEL", documentType: "SHIPPING_LABEL", label: "Courier shipping label", description: "Barcode, QR, tracking, COD amount, weight, recipient, area, sender and item quantity. Only stored courier data is printed; nothing is invented.", papers: ["LABEL_4X6", "LABEL_100X150", "A6", "THERMAL_80", "THERMAL_58", "CUSTOM"], defaultPaper: "LABEL_4X6" },
];

export const PAPER_LABEL: Record<PaperId, string> = {
  A4: "A4 (210 x 297 mm)",
  A5: "A5 (148 x 210 mm)",
  LABEL_4X6: "4 x 6 in label",
  LABEL_100X150: "100 x 150 mm label",
  A6: "A6 (105 x 148 mm)",
  THERMAL_80: "Thermal 80 mm roll (80 x 120 mm)",
  THERMAL_58: "Thermal 58 mm roll (58 x 100 mm)",
  CUSTOM: "Custom label size",
};

/** Bounds of a custom label (mm); the server rejects anything outside. */
export const CUSTOM_LABEL_LIMITS = { minWidthMm: 40, maxWidthMm: 150, minHeightMm: 50, maxHeightMm: 250 } as const;

export interface PrintSelection {
  templateId: PrintTemplateId;
  paper: PaperId;
  customWidthMm?: number;
  customHeightMm?: number;
}

export function templatesFor(type: PrintDocumentType): PrintTemplateInfo[] {
  return PRINT_TEMPLATES.filter((t) => t.documentType === type);
}

export function templateInfo(id: PrintTemplateId): PrintTemplateInfo {
  return PRINT_TEMPLATES.find((t) => t.id === id) as PrintTemplateInfo;
}

/** The first template of a type with its default paper. */
export function defaultSelection(type: PrintDocumentType): PrintSelection {
  const t = templatesFor(type)[0];
  return { templateId: t.id, paper: t.defaultPaper };
}

/** Picks a template: the paper resets to that template's default (a paper of another template is never carried over). */
export function selectTemplate(type: PrintDocumentType, templateId: PrintTemplateId): PrintSelection {
  const t = templatesFor(type).find((x) => x.id === templateId) ?? templatesFor(type)[0];
  return { templateId: t.id, paper: t.defaultPaper };
}

/** Why the selection cannot be sent (null when it is fine). */
export function selectionError(sel: PrintSelection): string | null {
  const t = templateInfo(sel.templateId);
  if (!t) return "Choose a template";
  if (!t.papers.includes(sel.paper)) return `${PAPER_LABEL[sel.paper] ?? sel.paper} is not available for ${t.label}`;
  if (sel.paper === "CUSTOM") {
    const L = CUSTOM_LABEL_LIMITS;
    const w = Number(sel.customWidthMm);
    const h = Number(sel.customHeightMm);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < L.minWidthMm || w > L.maxWidthMm || h < L.minHeightMm || h > L.maxHeightMm) {
      return `Custom size must be ${L.minWidthMm}-${L.maxWidthMm} mm wide and ${L.minHeightMm}-${L.maxHeightMm} mm high`;
    }
  }
  return null;
}

/** The template / paper part of the request body (custom size only for paper CUSTOM). */
export function selectionBody(sel: PrintSelection): Record<string, unknown> {
  return sel.paper === "CUSTOM"
    ? { templateId: sel.templateId, paper: sel.paper, customWidthMm: Number(sel.customWidthMm), customHeightMm: Number(sel.customHeightMm) }
    : { templateId: sel.templateId, paper: sel.paper };
}

/** "Previewing 10 of 14 orders (first 10). 2 skipped." */
export function previewNote(p: { previewedCount: number; selectedCount: number; skippedCount: number }): string {
  const base = p.previewedCount < p.selectedCount ? `Previewing ${p.previewedCount} of ${p.selectedCount} selected orders` : `Previewing ${p.previewedCount} order${p.previewedCount === 1 ? "" : "s"}`;
  return p.skippedCount > 0 ? `${base}; ${p.skippedCount} skipped.` : `${base}.`;
}

export interface PrintCheckRow {
  id: string;
  orderNumber: string | null;
  printable: boolean;
  reason: string | null;
  printCount: number;
  lastPrintedAt: string | null;
}

export interface PrintCheckResult {
  documentType: PrintDocumentType;
  documentLabel: string;
  requested: number;
  printableCount: number;
  rows: PrintCheckRow[];
}

/** Ids of the rows that will be printed, in the order shown. */
export function printableIds(rows: PrintCheckRow[]): string[] {
  return rows.filter((r) => r.printable).map((r) => r.id);
}

/** How many printable rows were already printed as this document before (a reprint is allowed but is called out). */
export function reprintCount(rows: PrintCheckRow[]): number {
  return rows.filter((r) => r.printable && r.printCount > 0).length;
}

/** "Print 3 orders", "Print 1 order" */
export function confirmLabel(type: PrintDocumentType, printable: number): string {
  const noun = `${printable} order${printable === 1 ? "" : "s"}`;
  return type === "PICKING_LIST" ? `Print checklist (${noun})` : type === "SHIPPING_LABEL" ? `Print ${printable === 1 ? "label" : "labels"} (${noun})` : `Print ${printable === 1 ? "invoice" : "invoices"} (${noun})`;
}

/** Headline for the review: "3 of 5 orders can be printed; 2 will be skipped." */
export function checkHeadline(res: Pick<PrintCheckResult, "requested" | "printableCount">): string {
  const skipped = res.requested - res.printableCount;
  const base = `${res.printableCount} of ${res.requested} order${res.requested === 1 ? "" : "s"} can be printed`;
  return skipped > 0 ? `${base}; ${skipped} will be skipped.` : `${base}.`;
}

/** "Printed 2 times, last 24 Nov 2026 13:05" / "Not printed yet" (Bangladesh time). */
export function printedNote(row: Pick<PrintCheckRow, "printCount" | "lastPrintedAt">): string {
  if (!row.printCount) return "Not printed yet";
  const when = row.lastPrintedAt
    ? new Date(row.lastPrintedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })
    : "";
  return `Printed ${row.printCount} time${row.printCount === 1 ? "" : "s"}${when ? `, last ${when}` : ""}`;
}

/** Splits a selection into the ids to send (de-duplicated, capped) and whether the cap cut something off. */
export function clampPrintIds(ids: string[]): { ids: string[]; truncated: boolean } {
  const unique = [...new Set(ids.filter(Boolean))];
  return { ids: unique.slice(0, PRINT_MAX_ORDERS), truncated: unique.length > PRINT_MAX_ORDERS };
}
