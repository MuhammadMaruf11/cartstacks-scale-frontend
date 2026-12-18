/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Image from "next/image";
import Link from "next/link";
import { Collapse } from "antd";
import {
  InstagramOutlined,
  TwitterOutlined,
  LinkedinOutlined,
  YoutubeOutlined,
  RedditOutlined,
  TikTokOutlined,
  WhatsAppOutlined,
  SendOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  MailOutlined,
} from "@ant-design/icons";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { useInvoiceSeller } from "@/hooks/usePaymentsInvoices";
import { FOOTER_SETUP_DATA } from "@/app/admin/settings/(page-settings)/footer-setup/_components/FooterSetupData";
import siteConfig from "@/config/site.config";
import { FaFacebookF } from "react-icons/fa";

const SOCIALS = [
  { key: "facebook", icon: <FaFacebookF />, title: "Facebook" },
  { key: "instagram", icon: <InstagramOutlined />, title: "Instagram" },
  { key: "twitter", icon: <TwitterOutlined />, title: "Twitter" },
  { key: "linkedin", icon: <LinkedinOutlined />, title: "LinkedIn" },
  { key: "youtube", icon: <YoutubeOutlined />, title: "YouTube" },
  { key: "reddit", icon: <RedditOutlined />, title: "Reddit" },
  { key: "tiktok", icon: <TikTokOutlined />, title: "TikTok" },
  { key: "whatsapp", icon: <WhatsAppOutlined />, title: "WhatsApp" },
  { key: "telegram", icon: <SendOutlined />, title: "Telegram" },
];

function LinkList({ links }: { links: any[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {links.map((link: any) => (
        <li key={link.id || link.name}>
          <Link
            href={link.path || "#"}
            className="rounded-sm text-sm text-text-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {link.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function LinkColumn({ title, links }: { title: string; links: any[] }) {
  return (
    <>
      <nav aria-label={title} className="hidden lg:block">
        <h2 className="mb-4 text-sm font-semibold text-text-secondary">{title}</h2>
        <LinkList links={links} />
      </nav>
      <div className="storefront-footer-accordion lg:hidden">
        <Collapse
          ghost
          expandIconPlacement="end"
          items={[
            {
              key: title,
              label: <span className="text-sm font-semibold text-text-secondary">{title}</span>,
              children: (
                <nav aria-label={title} className="pb-2 pl-1">
                  <LinkList links={links} />
                </nav>
              ),
            },
          ]}
        />
      </div>
    </>
  );
}

export default function Footer() {
  const { data: footerRes } = usePublicSiteSetting("footer_setup");
  const { data: socialRes } = usePublicSiteSetting("social_media_link");
  const { data: basicRes } = usePublicSiteSetting("basic_information");
  const { data: seller } = useInvoiceSeller();

  const savedConfig = footerRes?.data?.value ?? footerRes?.value ?? FOOTER_SETUP_DATA;
  // Admin-entered footer contacts win; otherwise use verified seller settings.
  // Omit any contact detail that is not configured.
  const config = {
    ...savedConfig,
    address: savedConfig.address || seller?.addressLines?.join(", ") || "",
    phone: savedConfig.phone || seller?.phone || "",
    email: savedConfig.email || seller?.email || "",
  };
  const social = socialRes?.data?.value ?? socialRes?.value ?? {};
  const basicInfo = basicRes?.data?.value ?? basicRes?.value;
  const customerService = config.customerService ?? FOOTER_SETUP_DATA.customerService;
  const company = config.company ?? FOOTER_SETUP_DATA.company;

  const getSocialHref = (key: string, val: string) => {
    if (key === "whatsapp" && !val.startsWith("http")) return `https://wa.me/${val}`;
    return val;
  };

  return (
    <footer
      className="storefront-footer mt-8 border-t border-border-subtle pb-7 pt-8 text-text-secondary sm:mt-10 sm:pt-10"
      id="customer-care-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 border-b border-border-subtle pb-7 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:pb-8">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href="/"
              aria-label={basicInfo?.siteName || "Store home"}
              className="inline-flex shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Image
                src={basicInfo?.footerLogo || basicInfo?.headerLogo || "/images/logo/logo.png"}
                alt={basicInfo?.siteName || "CartStacks Scale"}
                width={160}
                height={56}
                className="h-10 w-auto max-w-40 object-contain"
              />
            </Link>
            {basicInfo?.shortBio && (
              <p className="max-w-xl text-sm leading-6 text-text-muted">{basicInfo.shortBio}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2" aria-label="Social media">
            {SOCIALS.map((entry) => {
              const value = social[entry.key];
              if (!value) return null;
              return (
                <Link
                  key={entry.key}
                  href={getSocialHref(entry.key, value)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={entry.title}
                  title={entry.title}
                  className="storefront-footer-social flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-text-secondary transition-colors hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {entry.icon}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-[1fr_1fr_1.2fr] lg:gap-12 lg:py-8">
          <LinkColumn title="Customer support" links={customerService} />
          <LinkColumn title={`About ${basicInfo?.siteName || "us"}`} links={company} />

          <section aria-labelledby="storefront-footer-contact" className="py-4 lg:py-0">
            <h2 id="storefront-footer-contact" className="mb-4 text-sm font-semibold text-text-secondary">
              Contact
            </h2>
            <ul className="flex flex-col gap-3 text-sm text-text-secondary">
              {config.address && (
                <li className="flex items-start gap-2.5">
                  <EnvironmentOutlined aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                  <span>{config.address}</span>
                </li>
              )}
              {config.phone && (
                <li className="flex items-center gap-2.5">
                  <PhoneOutlined aria-hidden="true" className="shrink-0 text-primary" />
                  <a href={`tel:${config.phone}`} className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    {config.phone}
                  </a>
                </li>
              )}
              {config.email && (
                <li className="flex items-center gap-2.5">
                  <MailOutlined aria-hidden="true" className="shrink-0 text-primary" />
                  <a href={`mailto:${config.email}`} className="break-all rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    {config.email}
                  </a>
                </li>
              )}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-5 border-t border-border-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="mr-1 text-sm font-semibold text-text-secondary">Payment methods</span>
            <span className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1.5">bKash</span>
            <span className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1.5">Nagad</span>
            <span className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1.5">Cash on Delivery</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted sm:justify-end">
            <span>{config.copyright || "© CartStacks Scale. All rights reserved."}</span>
            <span aria-hidden="true">·</span>
            <span>v{siteConfig.appVersion}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
