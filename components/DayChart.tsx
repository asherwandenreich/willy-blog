"use client";

import { useState } from "react";

// Numbers per day as smooth areas that draw in from the left, with a hover crosshair: visits in Backend, calories on
// /calories. Colors are the --bk- ones (app/globals.css), which the page around it sets. `goal` adds a dashed line.
// The SVG stretches to its box (non-scaling strokes); text and the tooltip are HTML so they never stretch.
type Series<K extends string> = { key: K; label: string; color: string; fill: number };
const W = 1000, H = 300;

// Horizontal tangents at every point: smooth, and never overshoots below zero
const curve = (pts: [number, number][]) =>
  pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1], mx = (px + x) / 2;
    return `C${mx},${py} ${mx},${y} ${x},${y}`;
  }).join("");

const short = (day: string) => new Date(day + "T00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const weekday = (day: string) => new Date(day + "T00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

export default function DayChart<K extends string>({ data, series, label, goal }: {
  data: ({ day: string } & Record<K, number>)[]; series: Series<K>[]; label: string; goal?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const raw = Math.max(1, goal ?? 0, ...data.flatMap((d) => series.map((s) => d[s.key])));
  const week = data.length <= 7; // a week has room to name every day
  // 4 gridline steps (with a goal, only as many as it takes) of 1, 2 or 5 × 10ⁿ, so every axis label is a round number
  const p = 10 ** Math.floor(Math.log10(raw / 4)), tick = Math.max(1, [1, 2, 5, 10].find((k) => k * p >= raw / 4)! * p), steps = goal ? Math.ceil(raw / tick) : 4, max = tick * steps;
  const x = (i: number) => (i / Math.max(1, data.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="flex h-full min-h-48 flex-col">
      <div className="mb-3 flex items-center gap-4 text-xs text-(--bk-mute)">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
        ))}
        {goal && <span className="flex items-center gap-1.5"><i className="w-3 border-t border-dashed border-(--bk-mute)" />Goal</span>}
      </div>
      <div className="relative flex-1 pl-8 pb-5">
        {/* y axis: recessive gridlines */}
        {Array.from({ length: steps + 1 }, (_, i) => i / steps).map((t) => (
          <div key={t} className="absolute left-8 right-0 border-t border-(--bk-line)/60" style={{ bottom: `calc(${t} * (100% - 1.25rem) + 1.25rem)` }}>
            <span className="absolute -left-8 -top-2 w-6 text-right text-[10px] tabular-nums text-(--bk-mute)">{Math.round(max * t)}</span>
          </div>
        ))}
        <div className="relative h-full"
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))); }}
          onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img"
            aria-label={`${label} per day, last ${data.length} days`}>
            <defs>
              <clipPath id="bk-clip"><rect className="bk-reveal" x="0" y="-10" width={W} height={H + 20} /></clipPath>
              {series.map((s) => (
                <linearGradient key={s.key} id={`bk-g-${s.key}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity={s.fill} />
                  <stop offset="1" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            <g clipPath="url(#bk-clip)">
              {series.map((s) => {
                const line = curve(data.map((d, i) => [x(i), y(d[s.key])]));
                return (
                  <g key={s.key}>
                    <path d={`${line}L${W},${H}L0,${H}Z`} fill={`url(#bk-g-${s.key})`} />
                    <path d={line} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  </g>
                );
              })}
            </g>
          </svg>
          {goal && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-(--bk-mute)" style={{ bottom: `${(goal / max) * 100}%` }} />}
          {h && (<>
            <div className="pointer-events-none absolute inset-y-0 border-l border-dashed border-(--bk-mute)/60" style={{ left: `${(x(hover!) / W) * 100}%` }} />
            {series.map((s) => (
              <div key={s.key} className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-(--bk-panel)"
                style={{ left: `${(x(hover!) / W) * 100}%`, bottom: `${(h[s.key] / max) * 100}%`, background: s.color }} />
            ))}
            <div className={`pointer-events-none absolute top-0 z-10 rounded-lg border border-(--bk-line) bg-(--bk-raised) px-3 py-2 text-xs shadow-lg ${hover! > data.length / 2 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"}`}
              style={{ left: `${(x(hover!) / W) * 100}%` }}>
              <p className="mb-1 text-(--bk-mute)">{short(h.day)}</p>
              {[...series].reverse().map((s) => (
                <p key={s.key} className="flex items-center gap-2 whitespace-nowrap">
                  <i className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}<b className="ml-auto pl-3 tabular-nums">{h[s.key].toLocaleString("en-US")}</b>
                </p>
              ))}
            </div>
          </>)}
        </div>
        {/* x axis: every day of a week, otherwise first, middle and last */}
        <div className="absolute bottom-0 left-8 right-0 flex justify-between text-[10px] text-(--bk-mute)">
          {(week ? data.map((_, i) => i) : [0, Math.floor((data.length - 1) / 2), data.length - 1]).map((i) => <span key={i} className={week ? "flex w-0 justify-center" : ""}>{(week ? weekday : short)(data[i].day)}</span>)}
        </div>
      </div>
    </div>
  );
}
