// PHASE 12C-A-F2 - direct print of the invoice document ONLY.
//
// The admin shell is a fixed-height, overflow-hidden app (sidebar + header + scrolling main), so printing "the page" prints a
// clipped slice of the admin UI. Instead the invoice is mounted once more in #invoice-print-root directly under <body>
// (InvoicePrintRoot), and while `html.printing-invoice` is set the print stylesheet (invoice-print.css) hides every other body
// child. The class is removed on `afterprint`, so every other Print button in the admin (order page, contact messages) is untouched.

export const PRINTING_CLASS = "printing-invoice";
export const PRINT_ROOT_ID = "invoice-print-root";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Resolves when the logo / fonts of the print copy are ready (or after `timeoutMs`, so printing never hangs on a dead image). */
export async function waitForPrintAssets(root: ParentNode = document, timeoutMs = 3000): Promise<void> {
  const imgs = Array.from(root.querySelectorAll<HTMLImageElement>(`#${PRINT_ROOT_ID} img`));
  const ready = Promise.all([
    ...imgs.map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => undefined))),
    typeof document !== "undefined" && document.fonts?.ready ? document.fonts.ready.then(() => undefined) : Promise.resolve(),
  ]);
  await Promise.race([ready, sleep(timeoutMs)]);
}

/** Prints the mounted invoice (InvoicePrintRoot must be on the page). Returns false when there is nothing to print. */
export async function printInvoice(): Promise<boolean> {
  if (typeof window === "undefined" || !document.getElementById(PRINT_ROOT_ID)) return false;
  const html = document.documentElement;
  const cleanup = () => {
    html.classList.remove(PRINTING_CLASS);
    window.removeEventListener("afterprint", cleanup);
  };
  html.classList.add(PRINTING_CLASS);
  window.addEventListener("afterprint", cleanup);
  try {
    await waitForPrintAssets();
    window.print();
  } finally {
    // browsers that do not fire afterprint (or an error above): never leave the admin hidden
    setTimeout(cleanup, 60_000);
  }
  return true;
}
