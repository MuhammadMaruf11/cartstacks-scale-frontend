"use client";

import React from "react";
import { Collapse, Empty } from "antd";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export default function QueriesAccordion({ data }: { data: FaqItem[] }) {
  if (data.length === 0) {
    return <Empty className="storefront-faq-empty" description="No FAQs have been added yet" />;
  }

  return (
    <Collapse
      accordion
      className="storefront-faq-accordion"
      items={data.map((item) => ({
        key: item.id,
        label: <span className="font-medium">{item.question}</span>,
        children: <p className="text-slate-600 whitespace-pre-line">{item.answer}</p>,
      }))}
    />
  );
}
