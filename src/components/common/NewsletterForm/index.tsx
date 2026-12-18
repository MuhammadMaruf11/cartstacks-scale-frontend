"use client";

import { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// The only public entry point into the Subscribers list the admin panel
// manages — previously there was no newsletter signup anywhere on the site.
export default function NewsletterForm({
  variant = "default",
}: {
  /** "banner" = white pill form used on the Homepage newsletter banner. */
  variant?: "default" | "banner";
}) {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsSubmitting(true);
    try {
      // `consent: true` is sent only because the visitor submitted this form next to the visible consent wording below
      await clientApi.post(endpoints.subscribers.subscribe, { email, consent: true });
      // The server answers the same way for every address (it never reveals who is already subscribed)
      toast.success("Thank you! Your subscription request has been received.");
      setEmail("");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to subscribe. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const banner = variant === "banner";

  return (
    <div className={banner ? "w-full max-w-md" : "w-full"}>
    <form
      onSubmit={handleSubmit}
      className={
        banner
          ? "flex w-full max-w-md items-center rounded-xl bg-white p-1 shadow-inner"
          : "flex gap-2"
      }
    >
      <input
        type="email"
        required
        aria-label={banner ? "Email address" : undefined}
        placeholder={banner ? "Enter your email address..." : "Your email address"}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={
          banner
            ? "w-full min-w-0 border-none bg-transparent px-3 py-2 text-[13px] text-primary outline-none placeholder:text-text-muted focus:ring-0"
            : "flex-1 min-w-0 px-3 py-2 rounded bg-gray-800 border border-gray-700 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-gray-500"
        }
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className={
          banner
            ? "h-9 shrink-0 rounded-lg bg-secondary px-5 text-[12px] font-bold text-white transition-colors hover:bg-secondary/90 disabled:opacity-50"
            : "bg-white text-black px-4 py-2 rounded text-sm font-medium disabled:opacity-50 shrink-0"
        }
      >
        {isSubmitting ? "..." : "Subscribe"}
      </button>
    </form>
    <p className={banner ? "mt-2 text-[11px] leading-snug text-white/80" : "mt-2 text-xs leading-snug text-gray-400"}>
      By subscribing you agree to receive marketing emails from CartStacks Scale. You can unsubscribe at any time using the link
      in every email. See our{" "}
      <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
    </p>
    </div>
  );
}
