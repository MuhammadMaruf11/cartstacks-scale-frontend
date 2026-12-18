import Link from "next/link";
import HomeIcon from "./HomeIcon";

// "All Products Showcase" call-to-action → real /products listing.
export default function HomeCatalogGateway({
  chips = [],
  title = "All Products Showcase",
  text = "Browse the full catalog from all of our shops",
  buttonLabel = "Explore All Products",
}: {
  title?: string;
  text?: string;
  buttonLabel?: string;
  /** Real top-level category names. */
  chips?: string[];
}) {
  return (
    <section
      id="catalog-gateway-section"
      className="mx-auto w-full max-w-7xl px-4"
    >
      <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-5 shadow-xs md:flex-row">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-primary">
            <HomeIcon name="apps" className="text-[28px]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-black text-primary">
                {title}
              </h3>
            </div>
            <p className="mt-0.5 text-[12px] text-text-secondary">
              {text}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-text-secondary">
              {chips.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-surface-muted px-2.5 py-0.5"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
        <Link
          href="/products"
          className="hp-press flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-5 text-[13px] font-bold text-white shadow-sm hover:bg-orange-700"
        >
          {buttonLabel}
          <HomeIcon name="arrow_forward" className="text-[16px]" />
        </Link>
      </div>
    </section>
  );
}
