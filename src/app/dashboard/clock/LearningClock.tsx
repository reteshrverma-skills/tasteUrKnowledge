"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  addMinutes,
  clockParts,
  dragHourHand,
  dragMinuteHand,
  hourAngle,
  minuteAngle,
  stepMinuteHand,
  timeInWords,
} from "@/lib/clock-time";

type Hand = "hour" | "minute";

const START = 9 * 60;
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** Rounded, so the server and every browser render the same position. */
const onCircle = (hour: number, radius: number) => {
  const turn = (hour * Math.PI) / 6;
  return { x: (Math.sin(turn) * radius).toFixed(2), y: (-Math.cos(turn) * radius).toFixed(2) };
};

function Choice<T extends string | number | boolean>({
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

export function LearningClock() {
  const [time, setTime] = useState(START);
  const [step, setStep] = useState(5);
  const [twentyFourHour, setTwentyFourHour] = useState(false);
  const face = useRef<SVGSVGElement>(null);

  // A touch on a hand must drag it, not scroll the page. Browsers ignore
  // touch-action on shapes inside an SVG, and React's own touch listeners
  // cannot cancel the scroll, so this one is added directly. Touches elsewhere
  // on the clock still scroll.
  useEffect(() => {
    const svg = face.current;
    if (!svg) return;
    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as Element).closest("[role=slider]")) e.preventDefault();
    };
    svg.addEventListener("touchstart", onTouchStart, { passive: false });
    return () => svg.removeEventListener("touchstart", onTouchStart);
  }, []);

  const { hour, minute, period } = clockParts(time, twentyFourHour);
  const words = timeInWords(time);

  const onPointerDown = (e: PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (hand: Hand) => (e: PointerEvent<SVGGElement>) => {
    if (!face.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = face.current.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    // Too near the centre, the direction is meaningless and the hand would spin.
    if (Math.hypot(x, y) < box.width * 0.04) return;
    const angle = (Math.atan2(x, -y) * 180) / Math.PI;
    setTime((t) => (hand === "hour" ? dragHourHand(t, angle) : dragMinuteHand(t, angle, step)));
  };

  const onKeyDown = (hand: Hand) => (e: KeyboardEvent) => {
    const direction =
      e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : null;
    if (!direction) return;
    e.preventDefault();
    setTime((t) => (hand === "hour" ? addMinutes(t, direction * 60) : stepMinuteHand(t, direction, step)));
  };

  const handProps = (hand: Hand) => ({
    role: "slider",
    tabIndex: 0,
    "aria-valuetext": words,
    onPointerDown,
    onPointerMove: onPointerMove(hand),
    onKeyDown: onKeyDown(hand),
    className: "group cursor-grab active:cursor-grabbing outline-none",
  });

  return (
    <div className="grid gap-5 lg:grid-cols-2 items-start">
      <section className="card p-5">
        <svg
          ref={face}
          viewBox="-110 -110 220 220"
          role="group"
          aria-label="Clock"
          className="block w-full max-w-[460px] mx-auto select-none"
        >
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

          {/* The wide transparent lines are what a finger grabs. The small hand
              is on top, so when both point the same way each can be reached. */}
          <g
            {...handProps("minute")}
            aria-label="Big hand, minutes"
            aria-valuemin={0}
            aria-valuemax={59}
            aria-valuenow={time % 60}
            transform={`rotate(${minuteAngle(time)})`}
          >
            <line y2="-90" stroke="transparent" strokeWidth="24" strokeLinecap="round" />
            <line
              y1="12"
              y2="-67"
              className="stroke-explorer group-focus-visible:stroke-[8px]"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
          <g
            {...handProps("hour")}
            aria-label="Small hand, hours"
            aria-valuemin={0}
            aria-valuemax={23}
            aria-valuenow={Math.floor(time / 60)}
            transform={`rotate(${hourAngle(time)})`}
          >
            <line y2="-44" stroke="transparent" strokeWidth="24" strokeLinecap="round" />
            <line
              y1="10"
              y2="-42"
              className="stroke-challenger group-focus-visible:stroke-[11px]"
              strokeWidth="8"
              strokeLinecap="round"
            />
          </g>
          <circle r="6" className="fill-ink pointer-events-none" />
        </svg>
      </section>

      <section className="card p-5 space-y-5">
        <div className="rounded-2xl border-2 border-line-strong bg-ground px-4 py-6 text-center">
          <p className="font-display text-6xl sm:text-7xl font-semibold tabular text-ink">
            <span className="text-challenger">{hour}</span>:<span className="text-explorer">{minute}</span>
            {!twentyFourHour && <span className="ml-3 text-2xl sm:text-3xl text-ink-soft">{period}</span>}
          </p>
          <p className="mt-3 text-lg text-ink">{words}</p>
        </div>

        <ul className="space-y-1.5 text-sm text-ink-soft">
          <li>
            <strong className="text-challenger">Small hand</strong> shows the hour.
          </li>
          <li>
            <strong className="text-explorer">Big hand</strong> shows the minutes. Each number is 5 minutes.
          </li>
        </ul>

        <div className="space-y-3 border-t border-line pt-4">
          <Choice
            label="Morning or afternoon"
            options={[
              { value: "AM", label: "AM" },
              { value: "PM", label: "PM" },
            ]}
            value={period}
            onChange={(p) => p !== period && setTime((t) => addMinutes(t, 720))}
          />
          <Choice
            label="Time box"
            options={[
              { value: false, label: "12-hour" },
              { value: true, label: "24-hour" },
            ]}
            value={twentyFourHour}
            onChange={setTwentyFourHour}
          />
          <Choice
            label="Big hand moves by"
            options={[
              { value: 5, label: "5 minutes" },
              { value: 1, label: "1 minute" },
            ]}
            value={step}
            onChange={setStep}
          />
        </div>
      </section>
    </div>
  );
}
