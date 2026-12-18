/* eslint-disable @typescript-eslint/no-explicit-any */

import Image from "next/image";

export const HeroBanner = ({ content }: any) => (
  <section className="relative py-20">
    <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
      <div className="space-y-6">
        <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
          {content.title}
        </h1>
        <p className=" text-lg">{content.subtitle}</p>
      </div>
      {content.image && (
        <div className="relative aspect-video w-full rounded-2xl overflow-hidden shadow-xl border border-slate-800">
          <Image
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            src={content.image}
            alt="Hero"
            className="object-cover"
          />
        </div>
      )}
    </div>
  </section>
);
