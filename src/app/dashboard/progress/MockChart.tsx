"use client";

import { useState } from "react";

/** Subject lines use dataviz palette slots 1-4 in order (validated); Overall is ink. */
const SERIES = [
  { key: "Overall", color: "var(--color-ink)", width: 2.5 },
  { key: "English", color: "#257de0", width: 2 },
  { key: "Maths", color: "#f47230", width: 2 },
  { key: "Verbal", color: "#00b894", width: 2 },
  { key: "Non-Verbal", color: "#f2a600", width: 2 },
] as const;

export type MockPoint = { name: string; date: string; scores: Record<string, number | null> };

const W = 720;
const H = 220;
const PAD = { top: 12, right: 24, bottom: 28, left: 40 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

/**
 * Mock scores over time: one point per finished paper, oldest on the left,
 * as a percentage - overall and per subject on one 0-100% axis.
 */
export function MockChart({ points }: { points: MockPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = points.length;

  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * PLOT_W : PLOT_W / 2);
  const y = (v: number) => PAD.top + PLOT_H - (v / 100) * PLOT_H;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = n > 1 ? Math.round(((px - PAD.left) / PLOT_W) * (n - 1)) : 0;
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  const latest = points[n - 1];
  const h = hover !== null ? points[hover] : null;
  const tipLeft = hover !== null ? (x(hover) / W) * 100 : 0;
  // Label every paper when they fit, otherwise first, middle and last.
  const xLabels = n <= 6 ? points.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];

  return (
    <div className="mt-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden />
            {s.key}
            {latest.scores[s.key] != null && (
              <strong className="text-ink tabular">{latest.scores[s.key]}%</strong>
            )}
          </li>
        ))}
      </ul>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full h-auto touch-none select-none"
          role="img"
          aria-label={`Mock test scores over ${n} paper${n === 1 ? "" : "s"}; latest overall ${latest.scores.Overall}%`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {[0, 25, 50, 75, 100].map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-ink-faint)">
                {t}%
              </text>
            </g>
          ))}
          {xLabels.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 8}
              textAnchor={n > 1 && i === 0 ? "start" : n > 1 && i === n - 1 ? "end" : "middle"}
              fontSize={11}
              fill="var(--color-ink-faint)"
            >
              {points[i].name}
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

          {/* Subjects first so Overall draws on top. */}
          {[...SERIES].reverse().map((s) => {
            const pts = points.flatMap((p, i) => (p.scores[s.key] == null ? [] : [[x(i), y(p.scores[s.key]!)] as const]));
            return (
              <g key={s.key}>
                {pts.length > 1 && (
                  <path
                    d={pts.map(([px, py], k) => `${k ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ")}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.width}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {pts.map(([px, py], k) => (
                  <circle key={k} cx={px} cy={py} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
                ))}
              </g>
            );
          })}
        </svg>

        {h && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md"
            style={{
              left: `${tipLeft}%`,
              transform: `translateX(${tipLeft > 60 ? "calc(-100% - 10px)" : "10px"})`,
            }}
          >
            <p className="font-semibold text-ink">{h.name}</p>
            <p className="mb-1 text-ink-faint">{h.date}</p>
            {SERIES.map((s) =>
              h.scores[s.key] == null ? null : (
                <p key={s.key} className="flex items-center gap-2 text-ink-soft tabular">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden />
                  {s.key} <strong className="ml-auto pl-3 text-ink">{h.scores[s.key]}%</strong>
                </p>
              )
            )}
          </div>
        )}
      </div>

      <table className="sr-only">
        <caption>Mock test scores, per cent</caption>
        <thead>
          <tr>
            <th>Paper</th>
            {SERIES.map((s) => (
              <th key={s.key}>{s.key}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={i}>
              <td>
                {p.name}, {p.date}
              </td>
              {SERIES.map((s) => (
                <td key={s.key}>{p.scores[s.key] ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
