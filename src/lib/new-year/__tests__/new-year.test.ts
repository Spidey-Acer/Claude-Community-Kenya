import { describe, expect, it } from "vitest";
import {
  NEW_YEAR_AT, countdownAt, isNewYearSeason, rehearsalSeconds, untilNextChange, visitorsMidnight,
} from "../new-year";

const HOUR = 60 * 60 * 1000;

describe("midnight in Nairobi", () => {
  it("is nine in the evening in UTC", () => {
    expect(new Date(NEW_YEAR_AT).toISOString()).toBe("2026-12-31T21:00:00.000Z");
  });

  it("reads hours, minutes and seconds", () => {
    expect(countdownAt(NEW_YEAR_AT - (9 * HOUR + 5 * 60_000 + 7000))).toEqual({ hours: 9, minutes: 5, seconds: 7, left: 32707 });
  });

  it("shows 1 for the whole last second and zero on midnight, not before", () => {
    expect(countdownAt(NEW_YEAR_AT - 1000).left).toBe(1);
    expect(countdownAt(NEW_YEAR_AT - 1).left).toBe(1);
    expect(countdownAt(NEW_YEAR_AT).left).toBe(0);
  });

  it("stays at zero for anyone who comes later", () => {
    expect(countdownAt(NEW_YEAR_AT + 300 * 24 * HOUR)).toEqual({ hours: 0, minutes: 0, seconds: 0, left: 0 });
  });

  it("wakes when the reading changes, and stops once the year has turned", () => {
    expect(untilNextChange(NEW_YEAR_AT - 10_250)).toBe(250);
    expect(untilNextChange(NEW_YEAR_AT - 10_000)).toBe(1000);
    expect(untilNextChange(NEW_YEAR_AT)).toBeNull();
  });

  it("every wake moves the reading on by one", () => {
    let now = NEW_YEAR_AT - 5321;
    const seen = [countdownAt(now).left];
    for (let wait = untilNextChange(now); wait !== null; wait = untilNextChange(now)) {
      now += wait;
      seen.push(countdownAt(now).left);
    }
    expect(seen).toEqual([6, 5, 4, 3, 2, 1, 0]);
  });
});

describe("the home page's pointer", () => {
  it("shows on New Year's Eve and New Year's Day in Nairobi, and no other day", () => {
    expect(isNewYearSeason(Date.parse("2026-12-30T23:59:59+03:00"))).toBe(false);
    expect(isNewYearSeason(Date.parse("2026-12-31T00:00:00+03:00"))).toBe(true);
    expect(isNewYearSeason(Date.parse("2027-01-01T23:59:59+03:00"))).toBe(true);
    expect(isNewYearSeason(Date.parse("2027-01-02T00:00:00+03:00"))).toBe(false);
  });
});

describe("rehearsal", () => {
  it("takes 1 to 600 seconds", () => {
    expect(rehearsalSeconds("15")).toBe(15);
    expect(rehearsalSeconds("600")).toBe(600);
  });
  it("keeps the real clock for anything else", () => {
    for (const value of [undefined, "", "0", "601", "-5", "1e2", "ten", ["15", "20"]]) {
      expect(rehearsalSeconds(value)).toBeNull();
    }
  });
});

describe("a visitor in another time zone", () => {
  it("is told when midnight falls for them", () => {
    expect(visitorsMidnight("Europe/London")?.replace(/\s/g, " ")).toBe("Thursday 9:00 PM");
    expect(visitorsMidnight("Asia/Kolkata")?.replace(/\s/g, " ")).toBe("Friday 2:30 AM");
  });
  it("is told nothing extra on Nairobi's own time", () => {
    expect(visitorsMidnight("Africa/Nairobi")).toBeNull();
    expect(visitorsMidnight("Africa/Kampala")).toBeNull();
  });
});
