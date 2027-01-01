"use client";

export const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** Rounded, so the server and every browser render the same position. */
const onCircle = (hour: number, radius: number) => {
  const turn = (hour * Math.PI) / 6;
  return { x: (Math.sin(turn) * radius).toFixed(2), y: (-Math.cos(turn) * radius).toFixed(2) };
};

/** The clock's rim, ticks and numbers, drawn around (0, 0). */
export function Dial() {
  return (
    <>
      <circle r="105" className="fill-surface stroke-ink" strokeWidth="4" />
      {TICKS.map((i) => (
        <line
          key={i}
          y1="-101"
          y2={i % 5 === 0 ? -92 : -97}
          transform={`rotate(${i * 6})`}
          className={i % 5 === 0 ? "stroke-ink" : "stroke-ink-faint"}
          strokeWidth={i % 5 === 0 ? 2 : 1}
        />
      ))}
      {HOURS.map((h) => (
        <text
          key={h}
          {...onCircle(h, 80)}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-ink font-display font-semibold"
          fontSize="17"
        >
          {h}
        </text>
      ))}
    </>
  );
}

export function Choice<T extends string | number | boolean>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-ink-soft">{label}</span>
      <span className="flex rounded-lg border border-line-strong overflow-hidden">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={`px-4 py-2 text-sm font-medium transition ${
              o.value === value ? "bg-brand text-white" : "bg-surface text-ink-soft hover:bg-ground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}

/** One step set out like a written sum: the time, what changes, a line, the result. */
export function StepSum({
  className,
  color,
  from,
  change,
  to,
  note,
}: {
  className: string;
  color: string;
  from: string;
  change: string;
  to: string;
  /** A few words under the result, such as "next day". */
  note?: string | null;
}) {
  return (
    <p className={`${className} rounded-lg border border-line bg-surface px-1 py-2 text-center tabular`}>
      <span className="block">{from}</span>{" "}
      <span className={`block font-semibold ${color}`}>{change}</span>{" "}
      <strong className="mx-1 mt-1 block border-t border-line-strong pt-1 text-ink">{to}</strong>
      {note && <span className="block text-xs"> {note}</span>}
    </p>
  );
}
