/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react/no-unescaped-entities */
import { getContactAddresses } from "@/services/contactPublicService";
import { getPublicSetting } from "@/services/settingsPublicService";
import { extractGoogleMapEmbedSrc } from "@/lib/googleMapEmbed";
import Link from "next/link";
import {
  FaInstagram,
  FaYoutube,
  FaTiktok,
  FaTwitter,
  FaReddit,
  FaPinterest,
  FaDiscord,
  FaSnapchat,
  FaLinkedin,
  FaWhatsapp,
  FaTelegram,
  FaMailBulk,
  FaPhone,
  FaStore,
  FaFacebookF,
} from "react-icons/fa";
import { FaThreads } from "react-icons/fa6";

const SOCIAL_LIST = [
  { key: "facebook", icon: <FaFacebookF />, title: "Facebook" },
  { key: "youtube", icon: <FaYoutube />, title: "YouTube" },
  { key: "tiktok", icon: <FaTiktok />, title: "TikTok" },
  { key: "instagram", icon: <FaInstagram />, title: "Instagram" },
  { key: "twitter", icon: <FaTwitter />, title: "Twitter / X" },
  { key: "x", icon: <FaTwitter />, title: "Twitter / X" },
  { key: "reddit", icon: <FaReddit />, title: "Reddit" },
  { key: "pinterest", icon: <FaPinterest />, title: "Pinterest" },
  { key: "discord", icon: <FaDiscord />, title: "Discord" },
  { key: "snapchat", icon: <FaSnapchat />, title: "Snapchat" },
  { key: "linkedin", icon: <FaLinkedin />, title: "LinkedIn" },
  { key: "whatsapp", icon: <FaWhatsapp />, title: "WhatsApp" },
  { key: "telegram", icon: <FaTelegram />, title: "Telegram" },
  { key: "threads", icon: <FaThreads />, title: "Threads" },
];

export default async function ContactLeft() {
  const addresses = await getContactAddresses();
  const socialRes = await getPublicSetting("social_media_link");
  const basicInformationRes = await getPublicSetting("basic_information");
  const social = socialRes?.value ?? socialRes ?? {};
  const basicInformation =
    basicInformationRes?.value ?? basicInformationRes ?? {};
  const mapSrc = extractGoogleMapEmbedSrc(basicInformation?.googleMapEmbed);

  const getSocialHref = (key: string, val: string) => {
    if (key === "whatsapp" && !val.startsWith("http"))
      return `https://wa.me/${val}`;
    return val;
  };

  return (
    <div className="col-span-1 min-w-0 space-y-6 md:col-span-5">
      <div className="flex items-center gap-3">
        <div className="bg-primary text-white p-3 rounded-lg font-bold">G</div>
        <div>
          <h1 className="text-2xl font-bold">We're here to listen to you!</h1>
          <p className="text-slate-500 text-sm">Let's connect</p>
        </div>
      </div>

      {addresses.length === 0 && (
        <div className="storefront-content-card rounded-xl border px-2 py-4 text-sm text-slate-500 shadow-sm lg:p-6">
          Contact information hasn't been set up yet.
        </div>
      )}

      {addresses.map((address: any) => (
        <div
          key={address.id}
          className="storefront-content-card space-y-3 rounded-xl border px-2 py-4 shadow-sm lg:p-6"
        >
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-primary/10 p-3 text-primary">
              <FaStore />
            </div>
            <div>
              <h3 className="font-bold">{address.label}</h3>
              <p className="text-sm text-slate-600">{address.address}</p>
            </div>
          </div>

          {address.phone && (
            <div className="flex items-center gap-4 pl-1">
              <FaPhone className="text-slate-400" size={16} />
              <span className="text-sm text-slate-600">{address.phone}</span>
            </div>
          )}
          {address.email && (
            <div className="flex items-center gap-4 pl-1">
              <FaMailBulk className="text-slate-400" size={16} />
              <span className="text-sm text-slate-600">{address.email}</span>
            </div>
          )}
        </div>
      ))}

      {/* Dynamic Social Links Section */}
      <div className="storefront-content-card rounded-xl border px-2 py-4 shadow-sm lg:p-6">
        <p className="font-bold mb-3">Follow us</p>
        <div className="flex flex-wrap gap-2.5">
          {SOCIAL_LIST.map((s) => {
            const val = social[s.key];
            if (!val) return null;

            return (
              <Link
                key={s.key}
                href={getSocialHref(s.key, val)}
                target="_blank"
                rel="noopener noreferrer"
                title={s.title}
                aria-label={s.title}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-sm transition-colors hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {s.icon}
              </Link>
            );
          })}
        </div>
      </div>
      {/* Dynamic Social Links Section */}
      <div className="rounded-xl shadow-md overflow-hidden">
        {mapSrc && (
          <div className="w-full [&>iframe]:w-full [&>iframe]:h-87.5 md:[&>iframe]:h-112.5 [&>iframe]:rounded-lg [&>iframe]:border-0">
            {/* P6: rebuilt from a validated Google Maps URL — admin HTML is never injected. */}
            <iframe
              src={mapSrc}
              title="Store location map"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        )}
      </div>
    </div>
  );
}
