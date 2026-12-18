/* eslint-disable @typescript-eslint/no-explicit-any */
// Server-only helpers for the storefront's CONTENT pages (policies, About, FAQ).
// They read the very same records the page bodies render, so metadata and the
// sitemap can tell a real page from the "hasn't been set up yet" placeholder —
// which must not be indexed or listed as a valuable URL.
import type { Metadata } from "next";
import { getPolicyByType } from "@/services/policiesPublicService";
import { getPublicSetting } from "@/services/settingsPublicService";
import { getActiveFaqs } from "@/services/queriesPublicService";
import { buildPageMetadata, getSiteSeo } from "@/lib/seoServer";
import { clipText, plainText } from "@/lib/seoPolicy";

export type PolicyType = "terms" | "privacy" | "refund" | "booking";

export const POLICY_PAGES: Record<PolicyType, { path: string; title: string }> = {
  terms: { path: "/terms", title: "Terms & Conditions" },
  privacy: { path: "/privacy", title: "Privacy Policy" },
  refund: { path: "/refund", title: "Refund Policy" },
  booking: { path: "/booking", title: "Booking Policy" },
};

async function policyHtml(type: PolicyType): Promise<string> {
  const policy = await getPolicyByType();
  const data = policy?.data?.data || policy?.data || null;
  const item = Array.isArray(data) ? data.find((p: any) => p.type === type) : null;
  return typeof item?.content === "string" ? item.content : "";
}

/** Policy types whose page has real text (the same check the metadata uses). */
export async function policyTypesWithContent(): Promise<PolicyType[]> {
  const policy = await getPolicyByType();
  const data = policy?.data?.data || policy?.data || null;
  if (!Array.isArray(data)) return [];
  return (Object.keys(POLICY_PAGES) as PolicyType[]).filter((t) =>
    plainText(data.find((p: any) => p.type === t)?.content).length > 0,
  );
}

export async function hasAboutContent(): Promise<boolean> {
  const saved = await getPublicSetting("about_setup");
  return Array.isArray(saved?.sections) && saved.sections.some((s: any) => s?.isActive);
}

export async function hasFaqs(): Promise<boolean> {
  const faqs = await getActiveFaqs();
  return Array.isArray(faqs) && faqs.length > 0;
}

export async function policyMetadata(type: PolicyType): Promise<Metadata> {
  const { path, title } = POLICY_PAGES[type];
  const text = plainText(await policyHtml(type));
  return buildPageMetadata({
    title,
    description: text ? clipText(text, 155) : undefined,
    canonicalPath: path,
    // an unset policy renders a placeholder — don't index it
    noindex: text.length === 0,
  });
}

export async function aboutMetadata(): Promise<Metadata> {
  const [site, basic, has] = await Promise.all([getSiteSeo(), getPublicSetting("basic_information"), hasAboutContent()]);
  const bio = plainText(basic?.shortBio);
  return buildPageMetadata({
    title: "About Us",
    description: bio ? clipText(bio, 155) : `Learn more about ${site.siteName}.`,
    canonicalPath: "/about",
    noindex: !has,
  });
}

export async function contactMetadata(): Promise<Metadata> {
  const site = await getSiteSeo();
  return buildPageMetadata({
    title: "Contact Us",
    description: `Contact ${site.siteName}: store contact details and a form to send us a message.`,
    canonicalPath: "/contact",
  });
}

export async function faqMetadata(): Promise<Metadata> {
  const [site, has] = await Promise.all([getSiteSeo(), hasFaqs()]);
  return buildPageMetadata({
    title: "Frequently Asked Questions",
    description: `Answers to common questions about shopping with ${site.siteName}.`,
    canonicalPath: "/queries",
    noindex: !has,
  });
}
