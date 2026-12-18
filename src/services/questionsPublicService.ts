/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

export interface PublicQA {
  question: string;
  answer: string;
}

// Server-side read of the approved + answered Q&A of a product / category (first page only), used
// for FAQPage structured data. A failure just means no FAQ markup; the page still renders.
export async function getPublicQA(target: { productId?: string; categoryId?: string }, limit = 10): Promise<PublicQA[]> {
  try {
    const res = await api<any>(endpoints.questions.public, {
      params: { ...target, page: 1, limit },
      next: { revalidate: 120 },
    });
    const body = res?.data ?? res;
    const rows: any[] = Array.isArray(body) ? body : (body?.data ?? []);
    return rows
      .filter((r) => typeof r?.question === "string" && typeof r?.answer === "string" && r.answer.trim())
      .map((r) => ({ question: r.question, answer: r.answer }));
  } catch {
    return [];
  }
}

// FAQPage JSON-LD only from REAL approved Q&A; null when there is none (nothing invented).
export function faqJsonLd(items: PublicQA[]): Record<string, unknown> | null {
  if (items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: { "@type": "Answer", text: q.answer },
    })),
  };
}
