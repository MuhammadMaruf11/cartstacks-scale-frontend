"use client";

import { Button } from "antd";
import type { PagerView } from "@/lib/visitorTraffic";

// Previous / Next + "Showing a–b of n", driven only by the API's page meta. Disabled at the ends and while a page is loading.
export default function Pager({ pager, busy, onPage, label }: { pager: PagerView; busy: boolean; onPage: (page: number) => void; label: string }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
      <span data-testid="pager-range">Showing {pager.rangeText}</span>
      {pager.totalPages > 1 && (
        <span className="flex items-center gap-2">
          <Button size="small" disabled={!pager.hasPrev || busy} onClick={() => onPage(pager.page - 1)} aria-label={`Previous ${label}`}>Previous</Button>
          <span>Page {pager.page} of {pager.totalPages}</span>
          <Button size="small" disabled={!pager.hasNext || busy} onClick={() => onPage(pager.page + 1)} aria-label={`Next ${label}`}>Next</Button>
        </span>
      )}
    </div>
  );
}
