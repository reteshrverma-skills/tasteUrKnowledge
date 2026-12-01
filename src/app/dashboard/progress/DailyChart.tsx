"use client";

import { useState } from "react";
import type { DailyPoint } from "./daily";

/** Validated pair (dataviz palette slots 1 and 2). */
const ATTEMPTED = "#257de0";
const RIGHT = "#f47230";

const W = 520;
const H = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 34 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A round-number top for the y axis, split into 4 equal steps. */
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(v / 4)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * step * 4 >= v) return m * step * 4;
  return v;
}

/**
 * One subject's last month: questions attempted and questions correct per day,
 * as two lines on one count axis. Hovering shows that day's figures.
 */
export function DailyChart({ subject, points }: { subject: string; points: DailyPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);

  const totalAttempted = points.reduce((n, p) => n + p.attempted, 0);
  const totalRight = points.reduce((n, p) => n + p.right, 0);
  const top = niceMax(Math.max(...points.map((p) => p.attempted)));

  const x = (i: number) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * PLOT_W : PLOT_W / 2);
  const y = (v: number) => PAD.top + PLOT_H - (v / top) * PLOT_H;
  const path = (key: "attempted" | "right") =>
    points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");

  const ticks = [0, 1, 2, 3, 4].map((k) => (top / 4) * k);
  const xLabels = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - PAD.left) / PLOT_W) * (points.length - 1));
    setHover(Math.min(points.length - 1, Math.max(0, i)));
  };

  const h = hover !== null ? points[hover] : null;
  const tipLeft = hover !== null ? (x(hover) / W) * 100 : 0;

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold text-ink">{subject}</h3>
        <p className="text-xs text-ink-soft">Last {points.length} days</p>
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
        <li className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded" style={{ background: ATTEMPTED }} aria-hidden />
          Attempted <strong className="text-ink tabular">{totalAttempted.toLocaleString()}</strong>
        </li>
        <li className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded" style={{ background: RIGHT }} aria-hidden />
          Correct <strong className="text-ink tabular">{totalRight.toLocaleString()}</strong>
          {totalAttempted > 0 && (
            <span className="tabular">({Math.round((totalRight / totalAttempted) * 100)}%)</span>
          )}
        </li>
      </ul>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full h-auto touch-none select-none"
          role="img"
          aria-label={`${subject}: ${totalAttempted} questions attempted and ${totalRight} correct in the last ${points.length} days`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--color-line)"
                strokeWidth={1}
              />
              <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-ink-faint)">
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          ))}
          {xLabels.map((i, k) => (
            <text
              key={i}
              x={x(i)}
              y={H - 6}
              textAnchor={k === 0 ? "start" : k === 2 ? "end" : "middle"}
              fontSize={11}
              fill="var(--color-ink-faint)"
            >
              {dayLabel(points[i].day)}
            </text>
          ))}

          {hover !== null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="var(--color-line-strong)"
              strokeWidth={1}
            />
          )}

          <path d={path("attempted")} fill="none" stroke={ATTEMPTED} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={path("right")} fill="none" stroke={RIGHT} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {h && (
            <>
              <circle cx={x(hover!)} cy={y(h.attempted)} r={4.5} fill={ATTEMPTED} stroke="var(--color-surface)" strokeWidth={2} />
              <circle cx={x(hover!)} cy={y(h.right)} r={4.5} fill={RIGHT} stroke="var(--color-surface)" strokeWidth={2} />
            </>
          )}
        </svg>

        {h && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md"
            style={{
              left: `${tipLeft}%`,
              transform: `translateX(${tipLeft > 60 ? "calc(-100% - 10px)" : "10px"})`,
            }}
          >
            <p className="font-semibold text-ink">{dayLabel(h.day)}</p>
            <p className="text-ink-soft tabular">
              Attempted <strong className="text-ink">{h.attempted}</strong>
            </p>
            <p className="text-ink-soft tabular">
              Correct <strong className="text-ink">{h.right}</strong>
            </p>
          </div>
        )}

        {totalAttempted === 0 && (
          <p className="absolute inset-0 grid place-items-center text-sm text-ink-soft">
            Nothing practised in the last {points.length} days.
          </p>
        )}
      </div>

      <table className="sr-only">
        <caption>{subject}, questions per day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Attempted</th>
            <th>Correct</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <td>{dayLabel(p.day)}</td>
              <td>{p.attempted}</td>
              <td>{p.right}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
