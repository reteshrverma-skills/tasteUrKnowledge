import { describe, expect, it } from "vitest";
import {
  clockParts,
  dragHourHand,
  dragMinuteHand,
  hourAngle,
  minuteAngle,
  shiftTime,
  stepMinuteHand,
  timeInWords,
} from "@/lib/clock-time";

const at = (h: number, m = 0) => h * 60 + m;

describe("learning clock", () => {
  it("puts the hour hand halfway between numbers at half past", () => {
    expect(hourAngle(at(15, 30))).toBe(105);
    expect(minuteAngle(at(15, 30))).toBe(180);
  });

  it("carries the hour when the big hand passes 12, both ways", () => {
    expect(dragMinuteHand(at(3, 55), 0, 5)).toBe(at(4));
    expect(dragMinuteHand(at(4), -30, 5)).toBe(at(3, 55));
    expect(dragMinuteHand(at(23, 55), 1, 5)).toBe(at(0));
    expect(dragMinuteHand(at(0), -30, 5)).toBe(at(23, 55));
  });

  it("snaps the big hand to the chosen step", () => {
    expect(dragMinuteHand(at(9), 100, 5)).toBe(at(9, 15));
    expect(dragMinuteHand(at(9), 100, 1)).toBe(at(9, 17));
    expect(stepMinuteHand(at(9, 17), 1, 5)).toBe(at(9, 20));
    expect(stepMinuteHand(at(9, 17), -1, 5)).toBe(at(9, 15));
    expect(stepMinuteHand(at(0), -1, 5)).toBe(at(23, 55));
  });

  it("keeps the minutes when the small hand moves, and changes AM/PM past 12", () => {
    expect(dragHourHand(at(3, 45), 142.5)).toBe(at(4, 45));
    expect(dragHourHand(at(11, 45), 22.5)).toBe(at(12, 45));
    expect(dragHourHand(at(12), -30)).toBe(at(11));
  });

  it("leaves the time alone when a hand is dragged to where it already is", () => {
    for (let t = 0; t < 1440; t++) {
      expect(dragHourHand(t, hourAngle(t))).toBe(t);
      expect(dragMinuteHand(t, minuteAngle(t), 1)).toBe(t);
    }
  });

  it("writes the time in the box", () => {
    expect(clockParts(at(15, 45), false)).toEqual({ hour: "3", minute: "45", period: "PM" });
    expect(clockParts(at(15, 45), true).hour).toBe("15");
    expect(clockParts(at(0, 5), false)).toEqual({ hour: "12", minute: "05", period: "AM" });
    expect(clockParts(at(0, 5), true).hour).toBe("00");
  });

  it("adds and takes away time, and says when the day changes", () => {
    expect(shiftTime(at(9), 15)).toEqual({ time: at(9, 15), day: null });
    expect(shiftTime(at(9), -15)).toEqual({ time: at(8, 45), day: null });
    expect(shiftTime(at(11, 45), 30)).toEqual({ time: at(12, 15), day: null });
    expect(shiftTime(at(23, 45), 15)).toEqual({ time: at(0), day: "next day" });
    expect(shiftTime(at(0), -5)).toEqual({ time: at(23, 55), day: "day before" });
    expect(shiftTime(at(9), 1440)).toEqual({ time: at(9), day: "next day" });
    expect(shiftTime(at(22), 1440 + 180)).toEqual({ time: at(1), day: "2 days later" });
    expect(shiftTime(at(9), -2 * 1440)).toEqual({ time: at(9), day: "2 days before" });
  });

  it("says the time in words", () => {
    expect(timeInWords(at(15, 45))).toBe("quarter to four");
    expect(timeInWords(at(12, 40))).toBe("twenty to one");
    expect(timeInWords(at(23, 35))).toBe("twenty-five to twelve");
    expect(timeInWords(at(7, 30))).toBe("half past seven");
    expect(timeInWords(at(2, 17))).toBe("seventeen minutes past two");
    expect(timeInWords(at(2, 59))).toBe("one minute to three");
    expect(timeInWords(at(12))).toBe("twelve o'clock, midday");
  });
});
