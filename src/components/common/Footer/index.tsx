/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Image from "next/image";
import Link from "next/link";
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

function LinkColumn({ title, links }: { title: string; links: any[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-3 text-sm font-semibold text-text-secondary">
        {title}
      </h2>
      <ul className="flex flex-col gap-2.5">
        {links.map((link: any) => (
          <li key={link.id || link.name}>
            <Link
              href={link.path || "#"}
              className="rounded-sm text-text-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Footer() {
  const { data: footerRes } = usePublicSiteSetting("footer_setup");
  const { data: socialRes } = usePublicSiteSetting("social_media_link");
  const { data: basicRes } = usePublicSiteSetting("basic_information");

  const { data: seller } = useInvoiceSeller();

  const savedConfig =
    footerRes?.data?.value ?? footerRes?.value ?? FOOTER_SETUP_DATA;
  // Admin-entered footer contacts win; otherwise the verified seller config.
  // Anything still empty is not rendered (no invented contact details).
  const config = {
    ...savedConfig,
    address: savedConfig.address || seller?.addressLines?.join(", ") || "",
    phone: savedConfig.phone || seller?.phone || "",
    email: savedConfig.email || seller?.email || "",
  };
  const social = socialRes?.data?.value ?? socialRes?.value ?? {};
  const basicInfo = basicRes?.data?.value ?? basicRes?.value;

  const getSocialHref = (key: string, val: string) => {
    if (key === "whatsapp" && !val.startsWith("http"))
      return `https://wa.me/${val}`;
    return val;
  };

  return (
    <footer
      className="mt-6 border-t border-border-subtle bg-white pb-8 pt-10 text-text-secondary md:pb-10"
      id="customer-care-section"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 text-sm sm:grid-cols-2 sm:gap-x-8 sm:gap-y-10 lg:grid-cols-4 lg:gap-10 lg:px-6">
        {/* Brand & Bio */}
        <div>
          <div className="mb-4 flex items-center gap-2">
            <Link
              href="/"
              aria-label={basicInfo?.siteName || "Store home"}
              className="inline-flex rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Image
                src={
                  basicInfo?.footerLogo ||
                  basicInfo?.headerLogo ||
                  "/images/logo/logo.png"
                }
                alt={basicInfo?.siteName || "CartStacks Scale"}
                width={140}
                height={52}
                className="h-10 w-auto max-w-44 object-contain"
              />
            </Link>
          </div>
          <p className="mb-3 max-w-sm text-sm leading-6 text-text-muted">
            {basicInfo?.shortBio ||
              "Bangladesh's premier online destination for genuine electronics, motorbikes, fashion, and lifestyle essentials."}
          </p>
        </div>

        {/* Dynamic Columns */}
        <LinkColumn
          title="Customer Care"
          links={config.customerService ?? FOOTER_SETUP_DATA.customerService}
        />
        <LinkColumn
          title={`About ${basicInfo?.siteName || "us"}`}
          links={config.company ?? FOOTER_SETUP_DATA.company}
        />

        {/* Contact & Social Links */}
        <div>
          <h2 className="mb-3 text-sm font-semibold text-text-secondary">
            Contact &amp; Follow Us
          </h2>
          <ul className="mb-5 flex flex-col gap-3 text-sm text-text-secondary">
            {config.address && (
              <li className="flex items-start gap-2">
                <EnvironmentOutlined className="mt-0.5 text-primary shrink-0" />
                <span>{config.address}</span>
              </li>
            )}
            {config.phone && (
              <li className="flex items-center gap-2">
                <PhoneOutlined className="text-primary shrink-0" />
                <a
                  href={`tel:${config.phone}`}
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {config.phone}
                </a>
              </li>
            )}
            {config.email && (
              <li className="flex items-center gap-2">
                <MailOutlined className="text-primary shrink-0" />
                <a
                  href={`mailto:${config.email}`}
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {config.email}
                </a>
              </li>
            )}
          </ul>

          {/* Social Media List */}
          <div className="flex flex-wrap items-center gap-2.5">
            {SOCIALS.map((s) => {
              const val = social[s.key];
              if (!val) return null;
              return (
                <Link
                  key={s.key}
                  href={getSocialHref(s.key, val)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.title}
                  title={s.title}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-text-secondary transition-colors hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {s.icon}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Verified Payments & Copyright Bar */}
      <div className="mx-auto mt-10 flex max-w-7xl flex-col items-center justify-center gap-5 border-t border-border-subtle px-4 pt-6 text-center sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
          <span className="mr-1 text-sm font-semibold text-text-secondary">
            Verified Payments:
          </span>
          <span className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1.5">
            bKash
          </span>
          <span className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1.5">
            Nagad
          </span>
          <span className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1.5">
            Cash on Delivery
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-text-muted">
          <span>{config.copyright || "© CartStacks Scale. All rights reserved."}</span>
          <span>&middot;</span>
          <span>v{siteConfig.appVersion}</span>
        </div>
      </div>
    </footer>
  );
}
