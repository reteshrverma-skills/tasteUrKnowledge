/**
 * The learning clock's arithmetic. The whole clock is one number, minutes
 * since midnight (0 - 1439); both hands, the time box and the words are worked
 * out from it, so they can never disagree.
 */

const DAY = 24 * 60;

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** The shortest way round from one position to another on a dial of `size`. */
function shortestTurn(from: number, to: number, size: number): number {
  const delta = to - from;
  if (delta > size / 2) return delta - size;
  if (delta < -size / 2) return delta + size;
  return delta;
}

export const addMinutes = (time: number, minutes: number) => wrap(time + minutes, DAY);

/** "next day", "2 days later", "day before", "2 days before"; null for the same day. */
function dayInWords(days: number): string | null {
  if (days === 0) return null;
  if (days === 1) return "next day";
  if (days === -1) return "day before";
  return `${Math.abs(days)} days ${days > 0 ? "later" : "before"}`;
}

/** Time added or taken away (negative), and which day that lands on if not the same one. */
export function shiftTime(time: number, minutes: number) {
  return { time: addMinutes(time, minutes), day: dayInWords(Math.floor((time + minutes) / DAY)) };
}

/** Degrees clockwise from 12. The hour hand creeps on as the minutes pass. */
export const minuteAngle = (time: number) => (time % 60) * 6;
export const hourAngle = (time: number) => (time % 720) / 2;

/** Big hand dragged to `angle`: passing 12 carries the hour on, or back. */
export function dragMinuteHand(time: number, angle: number, step: number): number {
  const minute = wrap(Math.round(angle / 6 / step) * step, 60);
  return addMinutes(time, shortestTurn(time % 60, minute, 60));
}

/** Small hand dragged to `angle`: the hour changes, the minutes stay. */
export function dragHourHand(time: number, angle: number): number {
  const hour = wrap(Math.round((angle - (time % 60) / 2) / 30), 12);
  const current = Math.floor(time / 60) % 12;
  return addMinutes(time, shortestTurn(current, hour, 12) * 60);
}

/** Arrow keys on the big hand: to the next multiple of `step`, either way. */
export function stepMinuteHand(time: number, direction: 1 | -1, step: number): number {
  const next = direction > 0 ? Math.floor(time / step) + 1 : Math.ceil(time / step) - 1;
  return wrap(next * step, DAY);
}

const two = (n: number) => String(n).padStart(2, "0");

export function clockParts(time: number, twentyFourHour: boolean) {
  const hour = Math.floor(time / 60);
  return {
    hour: twentyFourHour ? two(hour) : String(hour % 12 || 12),
    minute: two(time % 60),
    period: hour < 12 ? ("AM" as const) : ("PM" as const),
  };
}

export const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "1 hour 15 minutes". */
export function amountInWords(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && count(h, "hour"), m && count(m, "minute")].filter(Boolean).join(" ");
}

const NUMBERS = [
  "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];

const inWords = (n: number) => (n <= 20 ? NUMBERS[n] : `twenty-${NUMBERS[n - 20]}`);

/** "quarter to four", "twenty past seven", "seventeen minutes past two". */
export function timeInWords(time: number): string {
  if (time === 0) return "twelve o'clock, midnight";
  if (time === 720) return "twelve o'clock, midday";

  const minute = time % 60;
  const hour = Math.floor(time / 60);
  const hourName = (h: number) => NUMBERS[h % 12 || 12];
  if (minute === 0) return `${hourName(hour)} o'clock`;
  if (minute === 30) return `half past ${hourName(hour)}`;

  const past = minute < 30;
  const count = past ? minute : 60 - minute;
  const amount =
    count === 15 ? "quarter" : count % 5 === 0 ? inWords(count) : `${inWords(count)} minute${count === 1 ? "" : "s"}`;
  return `${amount} ${past ? "past" : "to"} ${hourName(past ? hour : hour + 1)}`;
}
