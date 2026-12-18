"use client";

import { useEffect, useRef, useState } from "react";
import { Empty } from "antd";
import { SERIES, computeChart, formatCount, formatDayLabel, tooltipFor, visibleLabelIndexes, type DailyPoint } from "@/lib/visitorAnalytics";

const HEIGHT = 300;

// Dependency-free SVG line chart of the API's daily series. A null day BREAKS the line (no interpolation, no fabricated zero); a real 0
// is drawn at zero. Measures its own width, so text stays readable on a phone. Keyboard: Tab onto the chart, arrow keys move day to day.
export default function DailyTrafficChart({ daily }: { daily: DailyPoint[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const apply = () => setWidth(Math.max(260, Math.floor(el.clientWidth)));
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const g = computeChart(daily, width, HEIGHT);
  const tip = active !== null && daily[active] ? tooltipFor(daily[active]) : null;
  const tipLeft = active !== null ? Math.min(Math.max(g.xs[active] - 80, 0), Math.max(0, width - 170)) : 0;

  if (!daily.length || g.allNull) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No daily data is available for this period." />;
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setActive((a) => Math.min(daily.length - 1, (a ?? -1) + 1)); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setActive((a) => Math.max(0, (a ?? daily.length) - 1)); }
    else if (e.key === "Escape") setActive(null);
  };
  const band = daily.length > 1 ? (g.xs[1] - g.xs[0]) : width;

  return (
    <div>
      <ul className="mb-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-gray-700" aria-label="Chart legend">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash} /></svg>
            {s.label}
          </li>
        ))}
      </ul>
      <div ref={wrap} className="relative w-full" onMouseLeave={() => setActive(null)}>
        <svg
          width={width} height={HEIGHT} role="group" tabIndex={0} onKeyDown={onKey} onBlur={() => setActive(null)}
          aria-label="Daily visitors, sessions and page views. Use the left and right arrow keys to read each day."
          className="block max-w-full overflow-visible rounded focus:outline focus:outline-2 focus:outline-blue-500"
        >
          {g.yTicks.map((t) => (
            <g key={t.value}>
              <line x1={g.pad.left} x2={width - g.pad.right} y1={t.y} y2={t.y} stroke="#e5e7eb" />
              <text x={g.pad.left - 6} y={t.y + 4} textAnchor="end" fontSize="11" fill="#4b5563">{formatCount(Math.round(t.value))}</text>
            </g>
          ))}
          {visibleLabelIndexes(g.xs, g.labelEvery).map((i) => (
            <text key={daily[i].date} x={g.xs[i]} y={HEIGHT - 8} textAnchor="middle" fontSize="11" fill="#4b5563">{formatDayLabel(daily[i].date)}</text>
          ))}
          {active !== null && <line x1={g.xs[active]} x2={g.xs[active]} y1={g.pad.top} y2={HEIGHT - g.pad.bottom} stroke="#9ca3af" strokeDasharray="3 3" />}
          {SERIES.map((s) => (
            <g key={s.key}>
              {g.series[s.key].segments.map((d, k) => <path key={k} d={d} fill="none" stroke={s.color} strokeWidth="2.25" strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />)}
              {/* every real value gets a marker: an isolated day (neighbours missing) would otherwise be invisible */}
              {g.series[s.key].points.map((p) => <circle key={p.i} cx={p.x} cy={p.y} r={active === p.i ? 4.5 : daily.length <= 31 ? 2.75 : 0} fill={s.color} stroke="#fff" strokeWidth="1" />)}
            </g>
          ))}
          {daily.map((d, i) => (
            <rect key={d.date} x={g.xs[i] - band / 2} y={g.pad.top} width={band} height={HEIGHT - g.pad.top - g.pad.bottom} fill="transparent" onMouseEnter={() => setActive(i)} onMouseMove={() => setActive(i)} onClick={() => setActive(i)} />
          ))}
        </svg>
        {tip && (
          <div role="status" className="pointer-events-none absolute top-2 z-10 w-40 rounded border border-gray-200 bg-white p-2 text-xs shadow-md" style={{ left: tipLeft }}>
            <div className="mb-1 font-semibold text-gray-900">{tip.title}</div>
            {tip.rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: r.color }} />{r.label}</span>
                <span className={`tabular-nums ${r.value === "No data" ? "text-gray-500" : "font-medium text-gray-900"}`}>{r.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-gray-700">View as table</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full min-w-[320px] border-collapse text-left">
            <thead><tr className="border-b text-gray-600"><th className="py-1 pr-3 font-medium">Day</th>{SERIES.map((s) => <th key={s.key} className="py-1 pr-3 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.date} className="border-b border-gray-100">
                  <td className="py-1 pr-3">{formatDayLabel(d.date, true)}</td>
                  {SERIES.map((s) => <td key={s.key} className="py-1 pr-3 text-right tabular-nums">{d[s.key] === null ? <span className="text-gray-500">No data</span> : formatCount(d[s.key])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
