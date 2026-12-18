import Image from "next/image";
import Link from "next/link";
import { safeImageSrc } from "@/lib/slug";
import { safeHref } from "./layout/schedule";
import HomeSectionHeader from "./HomeSectionHeader";
import ProductRail from "./ProductRail";

export interface CommunityCard {
  title: string;
  text?: string;
  image?: string;
  link?: string;
  buttonLabel?: string;
}

// Bikubuy Community — auto-rolling horizontal rail using ProductRail.
export default function HomeCommunity({
  title,
  text,
  cards,
}: {
  title?: string;
  text?: string;
  cards: CommunityCard[];
}) {
  if (!title && cards.length === 0) return null;

  const items = cards.map((c, i) => {
    const src = safeImageSrc(c.image);
    const href = safeHref(c.link);
    return (
      <div
        key={`${c.title}-${i}`}
        className="group flex w-80 flex-shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
      >
        {src ? (
          <div className="relative aspect-video w-full overflow-hidden bg-gray-50">
            <Image
              src={src}
              alt={c.title}
              fill
              sizes="(min-width: 1024px) 400px, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </div>
        ) : null}
        <div className="flex flex-1 flex-col justify-between p-5 gap-3">
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-gray-900 group-hover:text-primary transition-colors line-clamp-1">
              {c.title}
            </h3>
            {c.text ? (
              <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                {c.text}
              </p>
            ) : null}
          </div>
          {href ? (
            <Link
              href={href}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-opacity hover:opacity-80 pt-1"
              {...(/^https?:/i.test(href)
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
            >
              <span>{c.buttonLabel?.trim() || "Learn more"}</span>
              <svg
                className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </Link>
          ) : null}
        </div>
      </div>
    );
  });

  return (
    <section
      id="community-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-hidden"
    >
      {title ? (
        <HomeSectionHeader
          icon="favorite"
          tileClassName="bg-primary/10 text-primary"
          title={title}
          subtitle={text}
        />
      ) : null}
      {cards.length > 0 ? (
        <ProductRail
          items={items}
          fade
          secondsPerItem={cards.length - 1}
          minLoopItems={Math.min(cards.length, 4)}
          itemWidth={88}
        />
      ) : null}
    </section>
  );
}
