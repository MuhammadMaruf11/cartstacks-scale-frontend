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
    <div>
      <h4 className="text-[13px] font-bold text-primary mb-2.5">
        {title}
      </h4>
      <ul className="flex flex-col gap-2">
        {links.map((link: any) => (
          <li key={link.id || link.name}>
            <Link
              href={link.path || "#"}
              className="hover:text-primary transition-colors"
            >
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
      className="bg-white border-t border-border-subtle mt-4 pt-8 pb-16 text-text-secondary"
      id="customer-care-section"
    >
      <div className="max-w-7xl mx-auto px-4 grid md:grid-cols-2 lg:grid-cols-4 gap-6 text-[12px]">
        {/* Brand & Bio */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Link href="/">
              <Image
                src={
                  basicInfo?.footerLogo ||
                  basicInfo?.headerLogo ||
                  "/images/logo/logo.png"
                }
                alt={basicInfo?.siteName || "CartStacks Scale"}
                width={100}
                height={36}
                className=""
              />
            </Link>
          </div>
          <p className="text-[11px] text-text-muted mb-3 leading-relaxed">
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
          title="About CartStacks Scale"
          links={config.company ?? FOOTER_SETUP_DATA.company}
        />
      

        {/* Contact & Social Links */}
        <div>
          <h4 className="text-[13px] font-bold text-primary mb-2.5">
            Contact &amp; Follow Us
          </h4>
          <ul className="flex flex-col gap-2.5 text-xs text-text-secondary mb-4">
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
                  className="hover:text-primary transition-colors"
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
                  className="hover:text-primary transition-colors"
                >
                  {config.email}
                </a>
              </li>
            )}
          </ul>

          {/* Social Media List */}
          <div className="flex items-center gap-3 flex-wrap">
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
                  className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center hover:bg-primary hover:text-white transition-colors text-sm"
                >
                  {s.icon}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Verified Payments & Copyright Bar */}
      <div className="max-w-7xl mx-auto px-4 mt-8 pt-6 border-t border-border-subtle flex flex-col items-center justify-center gap-4 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold">
          <span className="text-[13px] font-bold text-primary mr-1">
            Verified Payments:
          </span>
          <span className="px-2.5 py-1 bg-gray-100 rounded border border-border-subtle">
            bKash
          </span>
          <span className="px-2.5 py-1 bg-gray-100 rounded border border-border-subtle">
            Nagad
          </span>
          <span className="px-2.5 py-1 bg-gray-100 rounded border border-border-subtle">
            Cash on Delivery
          </span>
        </div>
        <div className="text-[11px] text-text-muted flex items-center gap-2">
          <span>{config.copyright || "© CartStacks Scale. All rights reserved."}</span>
          <span>&middot;</span>
          <span>v{siteConfig.appVersion}</span>
        </div>
      </div>
    </footer>
  );
}
