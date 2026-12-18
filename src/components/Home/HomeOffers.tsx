"use client";
import { useState } from "react";
import type { PublicShowcaseCoupon } from "@/services/couponPublicService";
import HomeSectionHeader from "./HomeSectionHeader";

const money = (v: number | string) => `৳${Number(v).toLocaleString("en-IN")}`;

/**
 * Voucher category drives the colour theme, the small badge label, and the CTA
 * button text on each card. The backend may send `category` directly on the
 * coupon payload; if it does not, we infer it from the existing discount
 * fields so legacy payloads still render with a sensible theme.
 */
type VoucherCategory = "INSTANT_VOUCHER" | "FLAT_CASHBACK" | "COMBO_SAVINGS";

type CategoryTheme = {
  /** Small pill badge at the top of the card. */
  badge: string;
  /** Card surface: border + subtle gradient background. */
  card: string;
  /** Accent colour used for the big offer title. */
  accent: string;
  /** CTA button background + hover. */
  button: string;
  /** Thin ribbon along the very top of the card. */
  ribbon: string;
  /** Tint behind the dashed code chip. */
  codeChip: string;
};

const CATEGORY_THEMES: Record<VoucherCategory, CategoryTheme> = {
  INSTANT_VOUCHER: {
    badge: "bg-orange-100 text-orange-700",
    card: "border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white",
    accent: "text-orange-600",
    button:
      "bg-orange-500 hover:bg-orange-600 focus-visible:ring-orange-400 text-white",
    ribbon: "bg-orange-500",
    codeChip: "bg-orange-50/60 text-orange-700",
  },
  FLAT_CASHBACK: {
    badge: "bg-blue-100 text-blue-700",
    card: "border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white",
    accent: "text-blue-600",
    button:
      "bg-blue-500 hover:bg-blue-600 focus-visible:ring-blue-400 text-white",
    ribbon: "bg-blue-500",
    codeChip: "bg-blue-50/60 text-blue-700",
  },
  COMBO_SAVINGS: {
    badge: "bg-primary/10 text-primary",
    card: "border-primary/20",
    accent: "text-primary/70",
    button:
      "bg-secondary hover:bg-secondary/90 focus-visible:ring-/primary-50 text-white",
    ribbon: "bg-/primary-60",
    codeChip: "bg-primary/5 text-primary",
  },
};

const CATEGORY_LABEL: Record<VoucherCategory, string> = {
  INSTANT_VOUCHER: "Instant Voucher",
  FLAT_CASHBACK: "Flat Cashback",
  COMBO_SAVINGS: "Combo Savings",
};

const CATEGORY_CTA: Record<VoucherCategory, string> = {
  INSTANT_VOUCHER: "Copy Code",
  FLAT_CASHBACK: "Copy Code",
  COMBO_SAVINGS: "Claim Bundle",
};

/**
 * Optional enrichment fields the backend may add to a showcase coupon so the
 * card can show a bespoke title/tagline instead of the auto-generated one.
 * All fields are optional — when absent we fall back to `describe()`.
 */
type ShowcaseCoupon = PublicShowcaseCoupon & {
  category?: VoucherCategory;
  /** Custom headline, e.g. "Helmet + Armour Set". */
  headline?: string;
  /** One-line eligibility note, e.g. "First App order or bKash payment". */
  tagline?: string;
};

function inferCategory(c: ShowcaseCoupon): VoucherCategory {
  if (
    c.category === "INSTANT_VOUCHER" ||
    c.category === "FLAT_CASHBACK" ||
    c.category === "COMBO_SAVINGS"
  ) {
    return c.category;
  }
  // Legacy payload fallback: derive a sensible category from discount fields.
  if (c.discountType === "PERCENTAGE") return "COMBO_SAVINGS";
  if (c.discountScope === "DELIVERY") return "FLAT_CASHBACK";
  return "INSTANT_VOUCHER";
}

function describe(c: ShowcaseCoupon): string {
  const v = Number(c.discountValue);
  if (c.discountType === "PERCENTAGE") {
    const scope = c.discountScope === "DELIVERY" ? " off delivery" : " off";
    return `${v}%${scope}`;
  }
  if (c.discountType === "FLAT") {
    if (c.discountScope === "DELIVERY")
      return `Free delivery up to ${money(v)}`;
    return `${money(v)} off`;
  }
  return "Special offer";
}

/** Headline shown big on the card: prefer a backend-supplied headline. */
function headlineFor(c: ShowcaseCoupon, category: VoucherCategory): string {
  if (c.headline?.trim()) return c.headline.trim();
  if (category === "FLAT_CASHBACK") return `Cashback ${money(c.discountValue)}`;
  if (category === "COMBO_SAVINGS")
    return `Save ${money(c.discountValue)} on bundles`;
  return `Save ${money(c.discountValue)}`;
}

/** Small eligibility / scope line under the headline. */
function taglineFor(c: ShowcaseCoupon): string | null {
  if (c.tagline?.trim()) return c.tagline.trim();
  if (c.minOrderValue != null && Number(c.minOrderValue) > 0) {
    return `Min order ${money(c.minOrderValue)}`;
  }
  return null;
}

function CopyButton({
  code,
  theme,
  label,
}: {
  code: string;
  theme: CategoryTheme;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be unavailable (insecure context / old browsers).
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`${label}: ${code}`}
      className={`mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold shadow-sm transition-colors focus:outline-none focus-visible:ring-2 ${theme.button}`}
    >
      <span className="material-icons text-base" aria-hidden>
        {copied ? "check" : "content_copy"}
      </span>
      {copied ? "Copied!" : label}
    </button>
  );
}

// Exclusive Offers & Coupons — real coupons the admin picked, already filtered by the backend to
// the ones that are currently redeemable. Nothing here is invented; with none valid it renders nothing.
export default function HomeOffers({
  coupons,
  title = "Exclusive Offers & Coupons",
  subtitle,
}: {
  coupons: ShowcaseCoupon[];
  title?: string;
  subtitle?: string;
}) {
  if (coupons.length === 0) return null;

  return (
    <section
      id="offers-coupons-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4"
    >
      <HomeSectionHeader
        icon="local_activity"
        tileClassName="bg-primary/10 text-primary"
        title={title}
        subtitle={subtitle}
      />

      {/* Limited-quantity banner */}
      <span className="flex w-fit items-center gap-1.5 self-start rounded-full bg-red-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
        <span className="material-icons text-sm" aria-hidden>
          timer
        </span>
        Limited Vouchers
      </span>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {coupons.map((c) => {
          const category = inferCategory(c);
          const theme = CATEGORY_THEMES[category];
          const headline = headlineFor(c, category);
          const tagline = taglineFor(c);

          return (
            <li
              key={c.id}
              className={`relative flex flex-col gap-2 overflow-hidden rounded-2xl border ${theme.card} p-5 shadow-sm transition-shadow hover:shadow-md`}
            >
              {/* Top colour ribbon */}
              <span
                className={`absolute inset-x-0 top-0 h-1.5 ${theme.ribbon}`}
                aria-hidden
              />

              {/* Category badge */}
              <span
                className={`mt-1 w-fit rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${theme.badge}`}
              >
                {CATEGORY_LABEL[category]}
              </span>

              {/* Big offer headline */}
              <span
                className={`text-2xl font-extrabold leading-tight ${theme.accent}`}
              >
                {headline}
              </span>

              {/* Eligibility / min-order line */}
              {tagline ? (
                <span className="text-sm text-text-secondary">{tagline}</span>
              ) : null}

              {/* Dashed code chip */}
              <div
                className={`mt-1 flex items-center justify-between gap-2 rounded-lg border border-dashed border-current/30 px-3 py-2 ${theme.codeChip}`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="material-icons text-base text-current/70"
                    aria-hidden
                  >
                    confirmation_number
                  </span>
                  <span className="font-mono text-sm font-bold tracking-widest">
                    {c.code}
                  </span>
                </span>
                {c.expiresAt ? (
                  <span className="text-[11px] text-current/70">
                    Until{" "}
                    {new Date(c.expiresAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                ) : null}
              </div>

              {/* CTA */}
              <CopyButton
                code={c.code}
                theme={theme}
                label={CATEGORY_CTA[category]}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
