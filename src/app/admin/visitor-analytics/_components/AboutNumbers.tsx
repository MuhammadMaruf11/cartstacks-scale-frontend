"use client";

import { Collapse } from "antd";
import { ABOUT_NUMBERS } from "@/lib/visitorAnalytics";

// PHASE 05E - short, plain-language definitions so a non-technical owner can read every figure correctly. Collapsed by default.
export default function AboutNumbers() {
  return (
    <Collapse
      size="small"
      data-testid="about-numbers"
      items={[
        {
          key: "about",
          label: "How to read these numbers",
          children: (
            <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
              {ABOUT_NUMBERS.map((a) => (
                <div key={a.term}>
                  <dt className="text-sm font-medium text-gray-900">{a.term}</dt>
                  <dd className="m-0 text-sm text-gray-600">{a.text}</dd>
                </div>
              ))}
            </dl>
          ),
        },
      ]}
    />
  );
}
