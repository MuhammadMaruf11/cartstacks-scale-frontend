import { Fragment, type CSSProperties, type ReactNode } from "react";
import "./home.css";

interface ProductRailProps {
  /** One node per card. Must each carry a stable key. */
  items: ReactNode[];
  /** Fade the left/right edges (used by some rails in the design). */
  fade?: boolean;
  /** Seconds the loop takes per item — higher is slower (reference ≈ 3–6s). */
  secondsPerItem?: number;
  /** Fewer items than this → plain scrollable row instead of a looping marquee. */
  minLoopItems?: number;
  /** Approx. width of one card + gap in px, used to size the loop. */
  itemWidth?: number;
  className?: string;
}

// Auto-rolling horizontal rail from the design. The list is rendered twice
// and translated by -50% for a seamless loop; the copy is `inert` +
// aria-hidden so keyboard and screen-reader users never meet duplicates.
// Pauses on hover/touch and degrades to a scrollable row for
// prefers-reduced-motion (see home.css).
export default function ProductRail({
  items,
  fade = false,
  secondsPerItem = 6,
  minLoopItems = 5,
  itemWidth = 236,
  className = "",
}: ProductRailProps) {
  if (items.length === 0) return null;

  const loop = items.length >= minLoopItems;
  // A seamless loop needs one set to be at least as wide as the widest
  // possible container, otherwise a gap shows at the end of each cycle.
  const repeat = Math.max(1, Math.ceil(1800 / (items.length * itemWidth)));
  const setItems = Array.from({ length: repeat }, (_, i) => (
    <Fragment key={i}>{items}</Fragment>
  ));
  const style = {
    "--hp-speed": `${Math.max(
      20,
      Math.round(items.length * repeat * secondsPerItem),
    )}s`,
  } as CSSProperties;

  return (
    <div
      className={`hp-marquee py-2 mx-4 ${fade ? "hp-mask-fade" : ""} ${
        loop ? "" : "hp-marquee-static"
      } ${className}`}
    >
      {loop ? (
        <div className="hp-marquee-track hp-reverse" style={style}>
          <div className="hp-marquee-set items-stretch">{setItems}</div>
          <div
            className="hp-marquee-set items-stretch"
            aria-hidden="true"
            inert
          >
            {setItems}
          </div>
        </div>
      ) : (
        <div className="hp-marquee-set items-stretch px-4">{items}</div>
      )}
    </div>
  );
}
