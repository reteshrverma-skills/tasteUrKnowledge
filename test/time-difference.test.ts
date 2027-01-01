import { describe, expect, it } from "vitest";
import { addMinutes, dragHourHand, dragMinuteHand } from "@/lib/clock-time";
import { findDifference, moveTime, readMoment, readTime } from "@/lib/time-difference";

const at = (date: string, time: string) => ({ date, time });
const between = (a: [string, string], b: [string, string]) =>
  findDifference(readMoment(at(...a))!, readMoment(at(...b))!);

describe("time difference", () => {
  it("counts on days, hours, then minutes", () => {
    const d = between(["2027-01-01", "22:30"], ["2027-01-04", "06:00"])!;
    expect(d).toMatchObject({ answer: "2 days 7 hours 30 minutes", also: "55 hours 30 minutes" });
    expect(d.steps.map((s) => [s.from, s.change, s.to])).toEqual([
      ["Fri, 1 Jan 2027, 10:30 PM", "+ 2 days", "Sun, 3 Jan 2027, 10:30 PM"],
      ["Sun, 3 Jan 2027, 10:30 PM", "+ 7 hours", "Mon, 4 Jan 2027, 5:30 AM"],
      ["Mon, 4 Jan 2027, 5:30 AM", "+ 30 minutes", "Mon, 4 Jan 2027, 6:00 AM"],
    ]);
  });

  it("leaves out what is not needed", () => {
    expect(between(["2027-01-01", "09:15"], ["2027-01-01", "11:40"])).toMatchObject({
      answer: "2 hours 25 minutes",
      also: "145 minutes",
    });
    expect(between(["2027-01-01", "09:00"], ["2027-01-01", "09:25"])).toMatchObject({ answer: "25 minutes", also: null });
    expect(between(["2027-01-01", "09:00"], ["2027-01-01", "09:00"])).toMatchObject({ answer: "0 minutes", also: null, steps: [] });
  });

  it("counts days over a leap day and a clock change", () => {
    expect(between(["2028-02-28", "09:00"], ["2028-03-01", "09:00"])!.answer).toBe("2 days");
    expect(between(["2027-03-27", "09:00"], ["2027-03-29", "09:00"])!.answer).toBe("2 days");
  });

  it("has no answer when the end is before the start, or something is missing", () => {
    expect(between(["2027-01-04", "09:00"], ["2027-01-04", "08:00"])).toBeNull();
    expect(readMoment(at("0020-01-03", "09:00"))).toBeNull();
    expect(readMoment(at("2027-01-03", ""))).toBeNull();
    expect(readTime("00:00")).toBe(0);
  });

  it("moves the date when a hand passes midnight, and not at midday", () => {
    expect(moveTime(at("2026-12-31", "23:55"), (t) => dragMinuteHand(t, 0, 5))).toEqual(at("2027-01-01", "00:00"));
    expect(moveTime(at("2027-01-01", "00:00"), (t) => dragMinuteHand(t, -30, 5))).toEqual(at("2026-12-31", "23:55"));
    expect(moveTime(at("2027-01-01", "23:00"), (t) => dragHourHand(t, 30))).toEqual(at("2027-01-02", "01:00"));
    expect(moveTime(at("2027-01-01", "11:00"), (t) => addMinutes(t, 60))).toEqual(at("2027-01-01", "12:00"));
    expect(moveTime(at("", "23:55"), (t) => addMinutes(t, 5))).toEqual(at("", "00:00"));
  });
});
