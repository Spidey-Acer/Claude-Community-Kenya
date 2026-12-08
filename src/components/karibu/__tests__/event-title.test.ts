import { describe, expect, it } from "vitest";
import { eventDayMonth, splitEventTitle, splitTitleCity } from "../kit/event-title";

describe("splitEventTitle", () => {
  it.each([
    ["Nairobi | Claude Meetup", "Nairobi", "Claude Meetup"],
    ["Nairobi | Claude Meetup Part 2", "Nairobi", "Claude Meetup Part 2"],
    ["Claude For Everyone | Mombasa", "Mombasa", "Claude For Everyone"],
    ["Nairobi | Fable 5.1 Build Day", "nairobi", "Fable 5.1 Build Day"],
    ["Impact Lab: AI Mashinani 02", "Nairobi", "Impact Lab: AI Mashinani 02"],
    ["Mombasa", "Mombasa", "Mombasa"],
    ["", "Nairobi", ""],
  ])("%s in %s becomes %s", (title, city, expected) => {
    expect(splitEventTitle(title, city)).toBe(expected);
  });

  it("keeps a title whole when stripping the city would empty it", () => {
    expect(splitEventTitle("Nairobi | ", "Nairobi")).toBe("Nairobi | ");
  });
});

describe("eventDayMonth", () => {
  it("reads the calendar day without a timezone shift", () => {
    expect(eventDayMonth("2026-10-24")).toEqual({ day: "24", month: "Oct" });
    expect(eventDayMonth("2026-01-01")).toEqual({ day: "1", month: "Jan" });
  });
  it("returns empty parts for a bad date", () => {
    expect(eventDayMonth("not-a-date")).toEqual({ day: "", month: "" });
    expect(eventDayMonth("2026-13-40")).toEqual({ day: "", month: "" });
  });
});

describe("splitTitleCity", () => {
  it.each([
    ["Nairobi | Fable 5.1 Build Day", "Fable 5.1 Build Day", "Nairobi"],
    ["Claude For Everyone | Mombasa", "Claude For Everyone", "Mombasa"],
    ["Claude Conversations — Nairobi", "Claude Conversations", "Nairobi"],
    ["Build Day — Results", "Build Day — Results", null],
    ["Impact Lab: AI Mashinani 02", "Impact Lab: AI Mashinani 02", null],
    ["Claude Impact Lab | AI Mashinani 02", "Claude Impact Lab | AI Mashinani 02", null],
    ["", "", null],
  ])("%s gives %s in %s", (raw, title, city) => {
    expect(splitTitleCity(raw)).toEqual({ title, city });
  });
});
