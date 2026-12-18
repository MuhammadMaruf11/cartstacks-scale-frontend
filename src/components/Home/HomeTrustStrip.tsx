import HomeIcon from "./HomeIcon";
import type { TrustTheme } from "./homeData";

const TILE: Record<TrustTheme, string> = {
  orange: "bg-orange-50 text-primary",
  emerald: "bg-emerald-50 text-tertiary",
  blue: "bg-blue-50 text-secondary",
  purple: "bg-purple-50 text-purple-600",
};

// Row of four reassurance tiles (delivery, returns, warranty…).
export default function HomeTrustStrip({
  items,
  id,
  hoverLift = false,
}: {
  items: { icon: string; theme: TrustTheme; title: string; text: string }[];
  id?: string;
  hoverLift?: boolean;
}) {
  return (
    <section id={id} className="mx-auto w-full max-w-7xl px-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((it) => (
          <div
            key={it.title}
            className={`flex items-center gap-3 rounded-xl border border-border-subtle bg-white p-3.5 shadow-xs ${
              hoverLift ? "hp-lift" : ""
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${TILE[it.theme]}`}
            >
              <HomeIcon name={it.icon} className="text-[22px]" />
            </div>
            <div className="min-w-0">
              <h4 className="text-[12px] font-bold text-primary">
                {it.title}
              </h4>
              <span className="text-[10px] text-text-muted">{it.text}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
