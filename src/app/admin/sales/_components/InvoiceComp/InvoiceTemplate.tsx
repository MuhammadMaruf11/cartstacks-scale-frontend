"use client";

import React from "react";
import "./invoice-print.css";
import { formatCents, invoiceBusinessLines, invoiceMetaLines, itemSubline, type InvoiceViewDto } from "@/lib/invoiceList";

// PHASE 12C-A-F1 - the invoice preview. It renders the server's InvoiceView (GET /invoices/:id -> `view`) and nothing else:
// the same object the PDF is drawn from. The totals block is `view.summary` printed verbatim (same rows, labels and strings as
// the PDF), and Paid / Due come from the payment ledger on the server - this component computes no money of its own.
// PHASE 12C-A-F2 - ONE document for preview, print preview and direct print (styled by invoice-print.css, which follows the PDF
// layout): business identity header (logo, name, address, contact, registration numbers), Customer / Delivery Address, items
// table with a header row that repeats on every printed page, totals, in words and an optional footer note.
//
// Address: the schema stores one address per order (the delivery address). There is no billing address, so there is no
// separate billing box and nothing is invented: the invoice shows a Customer box and a Delivery Address box.

interface InvoiceTemplateProps {
  view: InvoiceViewDto;
}

const InvoiceTemplate: React.FC<InvoiceTemplateProps> = ({ view }) => {
  const seller = view.seller;
  const name = seller?.name || "CartStacks Scale";
  const [logoFailed, setLogoFailed] = React.useState(false);
  const logo = seller?.logoUrl && !logoFailed ? seller.logoUrl : null;

  return (
    <article className="inv-sheet" data-invoice-number={view.invoiceNumber}>
      {/* Header: business identity (left), INVOICE + meta (right) */}
      <header className="inv-head">
        <div className="inv-biz">
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element -- print document: a plain <img> prints reliably; the URL is the same one the PDF fetches
            <img className="inv-logo" src={logo} alt={`${name} logo`} referrerPolicy="no-referrer" onError={() => setLogoFailed(true)} />
          )}
          <div className="inv-biz-name">{name}</div>
          {invoiceBusinessLines(seller, view.storeName).map((l, i) => (
            <p key={i} className={`inv-pre${l.reg ? " inv-reg" : ""}`}>
              {l.text}
            </p>
          ))}
        </div>
        <div className="inv-meta">
          <h1 className="inv-title">INVOICE</h1>
          {invoiceMetaLines(view).map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      </header>

      {/* Customer + the order's one real address */}
      <section className="inv-parties">
        <div className="inv-box">
          <div className="inv-box-title">Customer</div>
          <p>Name: {view.customer.name}</p>
          <p>Mobile: {view.customer.phone}</p>
          {view.customer.email && <p>Email: {view.customer.email}</p>}
        </div>
        <div className="inv-box">
          <div className="inv-box-title">Delivery Address</div>
          <p className="inv-pre">{view.deliveryAddress}</p>
          {view.deliveryZone && <p>Zone: {view.deliveryZone}</p>}
        </div>
      </section>

      {/* Items */}
      <table className="inv-items">
        <thead>
          <tr>
            <th className="c-sl">SL.</th>
            <th>Item Description</th>
            <th className="c-price">Price</th>
            <th className="c-qty">Quantity</th>
            <th className="c-total">Total</th>
          </tr>
        </thead>
        <tbody>
          {view.items.length > 0 ? (
            view.items.map((item) => {
              const sub = itemSubline(item);
              return (
                <tr key={item.sl}>
                  <td className="c-sl">{item.sl}</td>
                  <td>
                    <div>{item.name}</div>
                    {sub && <div className="inv-sub">{sub}</div>}
                  </td>
                  <td className="c-price">{formatCents(item.unitPriceCents)}</td>
                  <td className="c-qty">{item.quantity} Pics</td>
                  <td className="c-total">{formatCents(item.lineTotalCents)}</td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={5} style={{ textAlign: "center" }}>
                No items found
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr className="inv-qty-row">
            <td colSpan={3} style={{ textAlign: "right" }}>
              Total Qty:
            </td>
            <td />
            <td className="c-total">{view.totalQty}</td>
          </tr>
        </tfoot>
      </table>

      {/* Totals: the server's summary rows, verbatim (the PDF prints the same rows) */}
      <section className="inv-totals">
        {view.summary.map((row) => (
          <div
            key={row.key}
            className={`inv-totals-row${row.emphasis ? " is-strong" : ""}${row.key === "paid" ? " rule-above" : ""}`}
            data-summary-row={row.key}
          >
            <span>{row.label} :</span>
            <span>{row.value}</span>
          </div>
        ))}
      </section>

      <p className="inv-words">In Words: {view.inWords}</p>
      {seller?.footerNote && <p className="inv-note">{seller.footerNote}</p>}
    </article>
  );
};

export default InvoiceTemplate;
