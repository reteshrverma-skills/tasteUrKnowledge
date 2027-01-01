"use client";

import { useEffect, useRef, useState } from "react";
import {
  addMinutes,
  amountInWords,
  clockParts,
  count,
  shiftTime,
  timeInWords,
} from "@/lib/clock-time";
import { Choice, HOURS, StepSum } from "./clock-parts";
import { HandClock } from "./HandClock";

const DAY = 24 * 60;
const START = 9 * 60;
const PICKER = "rounded-lg border border-line-strong bg-surface px-2 py-2 text-sm text-ink tabular";
/** Minutes to add or take away: past 60, so a child sees 90 minutes become 1 hour 30. */
const DAYS = Array.from({ length: 32 }, (_, i) => i);
const MINUTES = Array.from({ length: 111 }, (_, i) => i);

interface Sum {
  from: number;
  sign: 1 | -1;
  /** Whole days, kept apart from the hours and minutes: they leave the hands where they are. */
  days: number;
  minutes: number;
  /** The hours and minutes as the child chose them. */
  picked: string;
}

export function LearningClock() {
  const [time, setTime] = useState(START);
  const [step, setStep] = useState(5);
  const [twentyFourHour, setTwentyFourHour] = useState(false);
  /** The last amount added or taken away, until the time is changed another way. */
  const [sum, setSum] = useState<Sum | null>(null);
  const [pickedDays, setPickedDays] = useState(0);
  const [pickedHours, setPickedHours] = useState(0);
  const [pickedMinutes, setPickedMinutes] = useState(15);
  const sweep = useRef(0);

  useEffect(() => () => cancelAnimationFrame(sweep.current), []);

  /** Any change that is not a sum: stops a moving hand and clears the sum. */
  const change = (next: (t: number) => number) => {
    cancelAnimationFrame(sweep.current);
    setSum(null);
    setTime(next);
  };

  /** Adds or takes away time, sweeping the hands there so the move can be followed. */
  const shift = (sign: 1 | -1) => {
    const minutes = picked;
    cancelAnimationFrame(sweep.current);
    // Pressed again while the hands are still moving: carry on from where they were going.
    const from = sum ? shiftTime(sum.from, sum.sign * sum.minutes).time : time;
    setSum({ from, sign, days: pickedDays, minutes, picked: pickedAs });
    const total = sign * minutes;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTime(addMinutes(from, total));
      return;
    }
    const length = Math.min(3000, 400 + minutes * 12);
    let began: number | null = null;
    const frame = (now: number) => {
      began ??= now;
      const done = Math.min(1, (now - began) / length);
      setTime(addMinutes(from, Math.round(total * done)));
      if (done < 1) sweep.current = requestAnimationFrame(frame);
    };
    sweep.current = requestAnimationFrame(frame);
  };

  const { hour, minute, period } = clockParts(time, twentyFourHour);
  const words = timeInWords(time);
  const written = (t: number) => {
    const p = clockParts(t, twentyFourHour);
    return `${p.hour}:${p.minute}${twentyFourHour ? "" : ` ${p.period}`}`;
  };
  // The minutes on offer follow "Big hand moves by".
  const minuteChoice = Math.floor(pickedMinutes / step) * step;
  const picked = pickedHours * 60 + minuteChoice;
  // As the child chose it, so "100 minutes" can be shown turning into "1 hour 40 minutes".
  const pickedAs = [amountInWords(pickedHours * 60), minuteChoice && count(minuteChoice, "minute")]
    .filter(Boolean)
    .join(" + ");
  const nothingPicked = pickedDays === 0 && picked === 0;

  const mark = sum && sum.sign < 0 ? "−" : "+";

  // The working: whole hours made from the minutes, then the days, the small hand's step and the big hand's.
  const total = sum ? amountInWords(sum.minutes) : "";
  const regrouped = sum !== null && sum.picked.replace(" + ", " ") !== total;
  const hourPart = sum ? sum.minutes - (sum.minutes % 60) : 0;
  const minutePart = sum ? sum.minutes % 60 : 0;
  const after = (minutes: number) => {
    const { time: t, day } = shiftTime(sum ? sum.from : time, sum ? sum.sign * minutes : 0);
    return { time: written(t), day };
  };
  const dayPart = sum ? sum.days * DAY : 0;
  const afterDays = after(dayPart);
  const afterHours = after(dayPart + hourPart);
  const answer = after(dayPart + hourPart + minutePart);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="card p-5 flex items-center">
        <HandClock label="Clock" time={time} step={step} onChange={change} className="max-w-[520px]" />
      </section>

      <div className="flex flex-col gap-5">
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
              onChange={(p) => p !== period && change((t) => addMinutes(t, 720))}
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

        <section className="card flex-1 p-5 space-y-3" aria-labelledby="sum-title">
          <h2 id="sum-title" className="font-display font-semibold text-ink">
            Add or take away time
          </h2>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
            <label className="grid gap-1 text-xs text-ink-soft">
              Days
              <select value={pickedDays} onChange={(e) => setPickedDays(Number(e.target.value))} className={PICKER}>
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs text-ink-soft">
              Hours
              <select
                value={pickedHours}
                onChange={(e) => setPickedHours(Number(e.target.value))}
                className={PICKER}
              >
                {[0, ...HOURS].map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs text-ink-soft">
              Minutes
              <select
                value={minuteChoice}
                onChange={(e) => setPickedMinutes(Number(e.target.value))}
                className={PICKER}
              >
                {MINUTES.filter((m) => m % step === 0).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <span className="flex flex-1 gap-2">
              <button
                type="button"
                disabled={nothingPicked}
                onClick={() => shift(1)}
                className="btn-primary flex-1 px-3 py-2 text-sm whitespace-nowrap"
              >
                + Add
              </button>
              <button
                type="button"
                disabled={nothingPicked}
                onClick={() => shift(-1)}
                className="btn-quiet flex-1 px-3 py-2 text-sm whitespace-nowrap"
              >
                − Take away
              </button>
            </span>
          </div>
          <div role="status" className="rounded-lg bg-ground px-3 py-3">
            {/* Room for the day under the new time, and for the whole working, is
                kept, so the page does not jump when they appear. */}
            <div className="grid min-h-[3.75rem] grid-cols-[repeat(5,auto)] sm:grid-cols-5 items-start gap-1 sm:gap-2 text-center">
              <p>
                <span className="block text-xs text-ink-soft">Start time</span>{" "}
                <strong className="text-sm sm:text-lg text-ink tabular whitespace-nowrap">{written(sum ? sum.from : time)}</strong>
              </p>
              <p>
                <span className="block text-xs text-ink-soft">Days</span>{" "}
                <strong className="text-sm sm:text-lg text-brand tabular">{sum ? `${mark} ${sum.days}` : "–"}</strong>
              </p>
              <p>
                <span className="block text-xs text-ink-soft">Hours</span>{" "}
                <strong className="text-sm sm:text-lg text-challenger tabular">{sum ? `${mark} ${hourPart / 60}` : "–"}</strong>
              </p>
              <p>
                <span className="block text-xs text-ink-soft">Minutes</span>{" "}
                <strong className="text-sm sm:text-lg text-explorer tabular">{sum ? `${mark} ${minutePart}` : "–"}</strong>
              </p>
              <p>
                <span className="block text-xs text-ink-soft">New time</span>{" "}
                <strong className="text-sm sm:text-lg text-ink tabular whitespace-nowrap">{sum ? answer.time : "?"}</strong>
                {sum && answer.day && <span className="block text-xs text-ink-soft"> {answer.day}</span>}
              </p>
            </div>
            <div className="mt-2 min-h-[9.25rem] border-t border-line pt-2 text-sm text-ink-soft">
              {sum ? (
                <>
                  {regrouped && (
                    <p className="mb-2 text-center">
                      {sum.picked} = <strong className="text-ink">{total}</strong>
                    </p>
                  )}
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs sm:text-sm">
                    {dayPart > 0 && (
                      <StepSum
                        className="sm:col-start-2 whitespace-nowrap"
                        color="text-brand"
                        from={written(sum.from)}
                        change={`${mark} ${count(sum.days, "day")}`}
                        to={afterDays.time}
                        note={afterDays.day}
                      />
                    )}
                    {hourPart > 0 && (
                      <StepSum
                        className="sm:col-start-3 whitespace-nowrap"
                        color="text-challenger"
                        from={afterDays.time}
                        change={`${mark} ${amountInWords(hourPart)}`}
                        to={afterHours.time}
                        note={afterHours.day}
                      />
                    )}
                    {minutePart > 0 && (
                      <StepSum
                        className="sm:col-start-4 whitespace-nowrap"
                        color="text-explorer"
                        from={afterHours.time}
                        change={`${mark} ${minutePart} min`}
                        to={answer.time}
                        note={answer.day}
                      />
                    )}
                  </div>
                </>
              ) : (
                <p className="text-center">Choose the days, hours and minutes, then press Add or Take away.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
