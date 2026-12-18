"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  FaFacebookF,
  FaInstagram,
  FaXTwitter,
  FaLinkedinIn,
  FaYoutube,
  FaRedditAlien,
  FaWhatsapp,
  FaTiktok,
} from "react-icons/fa6";
import {
  FiCheck,
  FiLink2,
  FiShare2,
} from "react-icons/fi";
import { usePublicSiteSetting } from "@/hooks/useSettings";
import { configuredSocialUrl } from "@/lib/socialLinks";
import {
  copyText,
  legacyCopyWithDocument,
  resolveProductShareUrl,
  shareLink,
  type ShareEnv,
} from "@/lib/shareActions";
import { FaTelegramPlane } from "react-icons/fa";

/** What the Copy link / Share buttons hand out. Omit it and only the social links are shown (as before). */
export interface ShareTarget {
  /** canonical product URL computed on the server (may be empty when no site URL is configured) */
  url?: string | null;
  slug?: string | null;
  title?: string | null;
}

const ACTION =
  "group relative inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-white text-neutral-700 border border-neutral-200 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary hover:shadow-[0_4px_10px_rgba(0,0,0,0.08)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const SOCIAL_BADGE =
  "group relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-600 border border-neutral-200 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_12px_rgba(0,0,0,0.1)] active:scale-95 cursor-pointer";

export default function ShareButtons({ share }: { share?: ShareTarget }) {
  const { data: socialRes } = usePublicSiteSetting("social_media_link");
  const social = socialRes?.data?.value ?? socialRes?.value ?? {};
  const socialUrl = (key: string, phone = false) => configuredSocialUrl(social?.[key], phone);
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => void (resetTimer.current && clearTimeout(resetTimer.current)),
    [],
  );

  // Resolved at click time, in the browser: the exact canonical URL, never the address bar (which may carry
  // ?utm_…, ?variant=… or a #fragment).
  const targetUrl = () =>
    resolveProductShareUrl({
      canonical: share?.url,
      slug: share?.slug,
      origin: window.location.origin,
    });
  const env = (): ShareEnv => ({
    nav: navigator as ShareEnv["nav"],
    legacyCopy: legacyCopyWithDocument(document),
  });
  const flashCopied = () => {
    setCopied(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), 2000);
  };

  const onCopy = async () => {
    const url = targetUrl();
    if (!url)
      return void toast.error("Couldn't work out this product's link.", {
        id: "product-share",
      });
    if ((await copyText(url, env())) === "copied") {
      flashCopied();
      toast.success("Product link copied", { id: "product-share" });
    } else {
      toast.error("Couldn't copy the link. Please copy it from the address bar.", { id: "product-share" });
    }
  };

  const onShare = async () => {
    const url = targetUrl();
    if (!url)
      return void toast.error("Couldn't work out this product's link.", {
        id: "product-share",
      });
    const name = share?.title?.trim() || undefined;
    const result = await shareLink({ title: name, text: name, url }, env());
    if (result === "copied") {
      flashCopied();
      toast.success(
        "Sharing isn't available here, so the product link was copied instead",
        { id: "product-share" },
      );
    } else if (result === "failed") {
      toast.error(
        "Couldn't share or copy the link. Please copy it from the address bar.",
        { id: "product-share" },
      );
    }
    // "shared": the system share sheet already confirmed it; "cancelled": the visitor closed it, nothing to say.
  };

  return (
    <div className="flex flex-col gap-2.5 pt-4">
      <span className="text-xs font-bold tracking-wider text-neutral-600 uppercase">
        Follow Us / Share:
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {share && (
          <div role="group" aria-label="Share this product"
            className="inline-flex items-center gap-1 rounded-full bg-neutral-50 p-1 border border-neutral-200/80"
          >
            <button
              type="button"
              onClick={onCopy}
              className={`${ACTION} ${
                copied
                  ? "border-emerald-500 bg-emerald-50 text-emerald-600"
                  : ""
              }`}
              aria-label="Copy product link"
              title="Copy link"
            >
              {copied ? (
                <FiCheck className="h-4 w-4 text-emerald-600" />
              ) : (
                <FiLink2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onShare}
              className={ACTION}
              aria-label="Share this product"
              title="Share"
            >
              <FiShare2 className="h-4 w-4" />
            </button>
          </div>
        )}

        {socialUrl("facebook") && (
          <Link
            href={socialUrl("facebook")!}
            target="_blank"
            rel="noopener noreferrer"
            title="Facebook"
            className={`${SOCIAL_BADGE} hover:bg-[#1877F2] hover:text-white hover:border-[#1877F2]`}
          >
            <FaFacebookF className="h-3.5 w-3.5" />
          </Link>
        )}
        {socialUrl("instagram") && (
          <Link
            href={socialUrl("instagram")!}
            target="_blank"
            rel="noopener noreferrer"
            title="Instagram"
            className={`${SOCIAL_BADGE} hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:text-white hover:border-pink-500`}
          >
            <FaInstagram className="h-4 w-4" />
          </Link>
        )}
        {socialUrl("twitter") && (
          <Link
            href={socialUrl("twitter")!}
            target="_blank"
            rel="noopener noreferrer"
            title="Twitter"
            className={`${SOCIAL_BADGE} hover:bg-neutral-900 hover:text-white hover:border-neutral-900`}
          >
            <FaXTwitter className="h-3.5 w-3.5" />
          </Link>
        )}
        {socialUrl("linkedin") && (
          <Link
            href={socialUrl("linkedin")!}
            target="_blank"
            rel="noopener noreferrer"
            title="LinkedIn"
            className={`${SOCIAL_BADGE} hover:bg-[#0A66C2] hover:text-white hover:border-[#0A66C2]`}
          >
            <FaLinkedinIn className="h-3.5 w-3.5" />
          </Link>
        )}
        {socialUrl("youtube") && (
          <Link
            href={socialUrl("youtube")!}
            target="_blank"
            rel="noopener noreferrer"
            title="YouTube"
            className={`${SOCIAL_BADGE} hover:bg-[#FF0000] hover:text-white hover:border-[#FF0000]`}
          >
            <FaYoutube className="h-4 w-4" />
          </Link>
        )}
        {socialUrl("reddit") && (
          <Link
            href={socialUrl("reddit")!}
            target="_blank"
            rel="noopener noreferrer"
            title="Reddit"
            className={`${SOCIAL_BADGE} hover:bg-[#FF4500] hover:text-white hover:border-[#FF4500]`}
          >
            <FaRedditAlien className="h-4 w-4" />
          </Link>
        )}
        {socialUrl("tiktok") && (
          <Link
            href={socialUrl("tiktok")!}
            target="_blank"
            rel="noopener noreferrer"
            title="TikTok"
            className={`${SOCIAL_BADGE} hover:bg-neutral-900 hover:text-white hover:border-neutral-900`}
          >
            <FaTiktok className="h-3.5 w-3.5" />
          </Link>
        )}
        {socialUrl("whatsapp", true) && (
          <Link
            href={socialUrl("whatsapp", true)!}
            target="_blank"
            rel="noopener noreferrer"
            title="WhatsApp"
            className={`${SOCIAL_BADGE} hover:bg-[#25D366] hover:text-white hover:border-[#25D366]`}
          >
            <FaWhatsapp className="h-4 w-4" />
          </Link>
        )}
        {socialUrl("telegram") && (
          <Link
            href={socialUrl("telegram")!}
            target="_blank"
            rel="noopener noreferrer"
            title="Telegram"
            className={`${SOCIAL_BADGE} hover:bg-[#26A5E4] hover:text-white hover:border-[#26A5E4]`}
          >
            <FaTelegramPlane className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
