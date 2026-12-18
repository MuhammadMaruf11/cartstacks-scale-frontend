"use client";

import { Card } from "antd";
import type { SummaryCard } from "@/lib/visitorTraffic";

// Small summary tiles: every value is an API figure (or the top row of an API list), "—" = unavailable.
export default function SummaryCards({ cards, label }: { cards: SummaryCard[]; label: string }) {
  if (!cards.length) return null;
  return (
    <ul className="grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4" aria-label={label}>
      {cards.map((c) => (
        <li key={c.key}>
          <Card size="small" className="h-full">
            <div className="text-xs font-medium text-gray-600">{c.title}</div>
            <div className="mt-1 break-words text-xl font-semibold tabular-nums text-gray-900" data-testid={`summary-${c.key}`}>{c.value}</div>
            <div className="mt-1 text-xs text-gray-500">{c.hint}</div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
