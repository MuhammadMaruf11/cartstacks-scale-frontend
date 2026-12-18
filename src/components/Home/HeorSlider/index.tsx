"use client";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Navigation, Pagination } from "swiper/modules";
import Image from "next/image";
import Link from "next/link";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import "../home.css";
import { heroFallbackSlides } from "../homeData";
import { trackBannerClickEvent } from "@/lib/storefrontEvents";

interface HeroBanner {
  id: string;
  image: string;
  link?: string | null;
}

interface Slide {
  id: string;
  image: string;
  link?: string | null;
  title?: string;
  subtitle?: string;
}

// Used only when the admin has not published any banner — keeps the
// previous fallback images, now with the design's captions.
const FALLBACK_SLIDES: Slide[] = heroFallbackSlides.map((s) => ({
  ...s,
  link: "/products",
}));

export default function HeroSlider({ banners }: { banners?: HeroBanner[] }) {
  const slides: Slide[] =
    banners && banners.length > 0 ? banners : FALLBACK_SLIDES;
  const canLoop = slides.length > 1;

  return (
    <section className="mx-auto flex w-full max-w-430 flex-col items-center justify-center px-4">
      <div className="hp-hero relative w-full">
        <Swiper
          modules={[Autoplay, Pagination, Navigation]}
          loop={canLoop}
          speed={600}
          autoplay={
            canLoop ? { delay: 4000, disableOnInteraction: false } : false
          }
          pagination={{ clickable: true }}
          navigation={canLoop}
          className="hp-hero-swiper relative aspect-[2/1] w-full md:aspect-[1688/480] overflow-hidden rounded-2xl bg-secondary shadow-xs"
        >
          {slides.map((slide, i) => {
            const hasCaption = !!slide.title;
            const content = (
              <div className="relative h-full w-full">
                <Image
                  src={slide.image}
                  alt={slide.title ?? "Banner"}
                  fill
                  priority={i === 0}
                  sizes="(max-width: 1720px) 100vw, 1720px"
                  className="object-cover object-center"
                />
                {/* No button: the whole slide is the link. The dark gradient only exists to keep a caption readable. */}
                {hasCaption && (
                  <>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute inset-x-4 bottom-8 z-10 max-w-2xl text-white sm:inset-x-8 sm:bottom-6 md:bottom-8">
                      <div className="text-[16px] font-extrabold leading-tight sm:text-[20px] md:text-[24px]">
                        {slide.title}
                      </div>
                      {slide.subtitle && (
                        <div className="mt-0.5 line-clamp-2 text-[12px] text-slate-200 sm:text-[13px] md:text-[15px]">
                          {slide.subtitle}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
            return (
              <SwiperSlide key={slide.id} className="h-full">
                {slide.link ? (
                  <Link
                    href={slide.link}
                    data-analytics-cta="hero_banner"
                    // PHASE 04 - admin banners only; the built-in fallback slides are not campaigns.
                    onClick={() => { if (banners && banners.length > 0) trackBannerClickEvent(slide.id, "hero"); }}
                    aria-label={slide.title ?? "View this offer"}
                    className="block h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
                  >
                    {content}
                  </Link>
                ) : (
                  content
                )}
              </SwiperSlide>
            );
          })}
        </Swiper>
      </div>
    </section>
  );
}
