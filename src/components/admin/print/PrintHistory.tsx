"use client";

import { useQuery } from "@tanstack/react-query";
import { PRINT_LABEL, type PrintDocumentType } from "@/lib/printDocuments";
import { printService } from "@/services/printService";

// PHASE 12C-A - who printed which document for this order, and when (the server's print audit log).
export default function PrintHistory({ orderId }: { orderId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["print-history", orderId],
    queryFn: () => printService.history(orderId),
  });
  const rows = data ?? [];
  return (
    <div className="admin-card print:hidden">
      <h2 className="admin-section-title">Print history</h2>
      {isLoading ? (
        <p className="text-sm text-text-secondary/70">Loading...</p>
      ) : isError ? (
        <p className="text-sm text-badge-discount">Could not load the print history.</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-text-secondary/70">Nothing has been printed for this order yet.</p>
      ) : (
        <ul className="text-sm space-y-1">
          {rows.map((r) => (
            <li key={r.id}>
              <span className="font-medium">{PRINT_LABEL[r.documentType as PrintDocumentType] ?? r.documentType}</span>
              {" - "}
              {new Date(r.printedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })}
              {r.printedBy ? ` by ${r.printedBy.name ?? "a staff member"}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
