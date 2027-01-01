"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import {
  addMinutes,
  dragHourHand,
  dragMinuteHand,
  hourAngle,
  minuteAngle,
  stepMinuteHand,
  timeInWords,
} from "@/lib/clock-time";
import { Dial } from "./clock-parts";

type Hand = "hour" | "minute";

/**
 * A clock whose hands can be dragged, or moved with the arrow keys. `time` is
 * minutes since midnight, `step` how many minutes the big hand moves by, and
 * `onChange` is given how to get the new time from the current one.
 */
export function HandClock({
  label,
  time,
  step,
  onChange,
  className,
}: {
  label: string;
  time: number;
  step: number;
  onChange: (next: (time: number) => number) => void;
  className: string;
}) {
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
    onChange((t) => (hand === "hour" ? dragHourHand(t, angle) : dragMinuteHand(t, angle, step)));
  };

  const onKeyDown = (hand: Hand) => (e: KeyboardEvent) => {
    const direction =
      e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : null;
    if (!direction) return;
    e.preventDefault();
    onChange((t) => (hand === "hour" ? addMinutes(t, direction * 60) : stepMinuteHand(t, direction, step)));
  };

  const handProps = (hand: Hand) => ({
    role: "slider",
    tabIndex: 0,
    "aria-valuetext": timeInWords(time),
    onPointerDown,
    onPointerMove: onPointerMove(hand),
    onKeyDown: onKeyDown(hand),
    className: "group cursor-grab active:cursor-grabbing outline-none",
  });

  return (
    <svg
      ref={face}
      viewBox="-110 -110 220 220"
      role="group"
      aria-label={label}
      className={`block w-full mx-auto select-none ${className}`}
    >
      <Dial />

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
  );
}
