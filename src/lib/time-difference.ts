import { amountInWords, clockParts, count } from "@/lib/clock-time";

/**
 * The difference between two dates with times, and the steps that count on
 * from the first to the second. Everything is in minutes and read as UTC, so a
 * day is always 24 hours: the clocks going forward or back does not change the
 * answer.
 */

const DAY = 24 * 60;

/** A date and a time as their inputs hold them: "2027-01-03" and "09:15". */
export interface Moment {
  date: string;
  time: string;
}

/** Minutes since midnight, or null while the time is incomplete. */
export function readTime(time: string): number | null {
  const clock = /^(\d{2}):(\d{2})/.exec(time);
  return clock ? Number(clock[1]) * 60 + Number(clock[2]) : null;
}

/** Midnight at the start of the date, in minutes, or null while it is incomplete. */
function readDate(date: string): number | null {
  // A year still being typed reads as 0002, 0020 and so on.
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return null;
  const day = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(day) ? null : day / 60000;
}

export function readMoment({ date, time }: Moment): number | null {
  const day = readDate(date);
  const minutes = readTime(time);
  return day === null || minutes === null ? null : day + minutes;
}

/**
 * A hand moved: `next` gives the new time from the old. A hand never moves more
 * than half a day at once, so a bigger jump means it passed midnight, and the
 * date goes on or back a day with it.
 */
export function moveTime(moment: Moment, next: (time: number) => number): Moment {
  const before = readTime(moment.time);
  if (before === null) return moment;
  const after = next(before);
  const [hour, minute] = [Math.floor(after / 60), after % 60].map((n) => String(n).padStart(2, "0"));
  const days = after - before > DAY / 2 ? -1 : after - before < -DAY / 2 ? 1 : 0;
  const day = readDate(moment.date);
  return {
    time: `${hour}:${minute}`,
    date: days && day !== null ? new Date((day + days * DAY) * 60000).toISOString().slice(0, 10) : moment.date,
  };
}

export function writeMoment(moment: number): string {
  const { hour, minute, period } = clockParts(((moment % DAY) + DAY) % DAY, false);
  const date = new Date(moment * 60000).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${date}, ${hour}:${minute} ${period}`;
}

export type Unit = "day" | "hour" | "minute";

export interface Difference {
  /** "2 days 7 hours 30 minutes". */
  answer: string;
  /** The same without days ("55 hours 30 minutes") or hours ("145 minutes"); null when it would only repeat it. */
  also: string | null;
  steps: { unit: Unit; change: string; from: string; to: string }[];
}

/** Null when the end is before the start. */
export function findDifference(start: number, end: number): Difference | null {
  const total = end - start;
  if (total < 0) return null;

  const parts: { unit: Unit; n: number; size: number }[] = [
    { unit: "day", n: Math.floor(total / DAY), size: DAY },
    { unit: "hour", n: Math.floor((total % DAY) / 60), size: 60 },
    { unit: "minute", n: total % 60, size: 1 },
  ];
  const used = parts.filter((p) => p.n > 0);

  let at = start;
  const steps = used.map(({ unit, n, size }) => {
    const next = at + n * size;
    const step = { unit, change: `+ ${count(n, unit)}`, from: writeMoment(at), to: writeMoment(next) };
    at = next;
    return step;
  });

  const answer = used.map(({ unit, n }) => count(n, unit)).join(" ") || "0 minutes";
  const other = total >= DAY ? amountInWords(total) : count(total, "minute");
  return { answer, also: other === answer ? null : other, steps };
}
