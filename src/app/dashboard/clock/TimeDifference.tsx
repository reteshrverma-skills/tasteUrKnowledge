"use client";

import { useState } from "react";
import { clockParts, timeInWords } from "@/lib/clock-time";
import { findDifference, moveTime, readMoment, readTime, type Moment, type Unit } from "@/lib/time-difference";
import { StepSum } from "./clock-parts";
import { HandClock } from "./HandClock";

const COLORS: Record<Unit, string> = { day: "text-brand", hour: "text-challenger", minute: "text-explorer" };

/** Today, or some days on, as a date input holds it. */
const dayFromNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};

function MomentCard({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Moment;
  onChange: (next: (value: Moment) => Moment) => void;
}) {
  const clock = readTime(value.time);
  const parts = clock === null ? null : clockParts(clock, false);
  return (
    <section className="card p-5 space-y-4">
      <h2 className="font-display font-semibold text-ink">{title}</h2>
      <div className="flex flex-wrap gap-3">
        <label className="flex-1 min-w-36">
          <span className="label">Date</span>
          <input
            type="date"
            value={value.date}
            onChange={(e) => {
              const date = e.target.value;
              onChange((v) => ({ ...v, date }));
            }}
            className="field"
          />
        </label>
        <label className="flex-1 min-w-32">
          <span className="label">Time</span>
          <input
            type="time"
            value={value.time}
            onChange={(e) => {
              const time = e.target.value;
              onChange((v) => ({ ...v, time }));
            }}
            className="field"
          />
        </label>
      </div>
      {clock !== null && parts && (
        <div className="text-center">
          <HandClock
            label={`${title} clock`}
            time={clock}
            step={5}
            onChange={(next) => onChange((v) => moveTime(v, next))}
            className="max-w-[300px]"
          />
          <p className="mt-3 font-display text-2xl font-semibold tabular text-ink">
            <span className="text-challenger">{parts.hour}</span>:<span className="text-explorer">{parts.minute}</span>{" "}
            <span className="text-base text-ink-soft">{parts.period}</span>
          </p>
          <p className="text-sm text-ink-soft">{timeInWords(clock)}</p>
        </div>
      )}
    </section>
  );
}

/** How long it is from one date and time to another, counted on step by step. */
export function TimeDifference() {
  const [start, setStart] = useState<Moment>(() => ({ date: dayFromNow(0), time: "09:15" }));
  const [end, setEnd] = useState<Moment>(() => ({ date: dayFromNow(1), time: "11:40" }));

  const from = readMoment(start);
  const to = readMoment(end);
  const ready = from !== null && to !== null;
  const difference = ready ? findDifference(from, to) : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <MomentCard title="Start" value={start} onChange={setStart} />
        <MomentCard title="End" value={end} onChange={setEnd} />
      </div>

      <section className="card p-5" role="status">
        {!difference ? (
          <p className="text-center text-sm text-ink-soft">
            {ready ? "The end is before the start. Choose a later end." : "Fill in the start and the end to see the difference."}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-ink-soft">Difference</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-ink">{difference.answer}</p>
              {difference.also && <p className="mt-1 text-sm text-ink-soft">That is the same as {difference.also}.</p>}
            </div>
            {difference.steps.length > 0 && (
              <div className="rounded-lg bg-ground p-3">
                <p className="mb-2 text-center text-sm text-ink-soft">Count on from the start:</p>
                <div className="flex flex-col sm:flex-row justify-center gap-2 text-sm text-ink-soft">
                  {difference.steps.map((s) => (
                    <StepSum
                      key={s.unit}
                      className="sm:w-56"
                      color={COLORS[s.unit]}
                      from={s.from}
                      change={s.change}
                      to={s.to}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
