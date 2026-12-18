"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import InvoiceTemplate from "./InvoiceTemplate";
import { PRINT_ROOT_ID } from "@/lib/invoicePrint";
import type { InvoiceViewDto } from "@/lib/invoiceList";

// PHASE 12C-A-F2 - the print copy of the invoice, mounted straight under <body> (outside the admin shell) so that, while
// printing, nothing but the invoice is visible. Hidden on screen. Mount it only while an invoice preview is open.
// The page footer ("<invoice no>   Page x of y") uses CSS page-margin boxes (supported by current Chromium; other browsers
// simply print without it). The invoice number is reduced to safe characters before it is placed in the stylesheet.

const noop = () => () => undefined;

export default function InvoicePrintRoot({ view }: { view: InvoiceViewDto }) {
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  const no = view.invoiceNumber.replace(/[^A-Za-z0-9._-]/g, "");
  return createPortal(
    <div id={PRINT_ROOT_ID}>
      <style>{`@media print { @page { @bottom-left { content: "${no}"; font-size: 8pt; color: #6b7280; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 8pt; color: #6b7280; } } }`}</style>
      <InvoiceTemplate view={view} />
    </div>,
    document.body,
  );
}
