import { afterEach, describe, expect, it, vi } from "vitest"
import { formatDay, formatMonth, tieTime, timeNamesDay } from "../dates"

afterEach(() => vi.unstubAllEnvs())

describe("formatDay", () => {
  it("writes the full day without a weekday by default", () => {
    expect(formatDay("2026-12-31")).toBe("31 December 2026")
  })

  it("writes the weekday form with no comma", () => {
    expect(formatDay("2026-12-31", "weekday")).toBe("Thu 31 Dec 2026")
  })

  it("writes the short forms", () => {
    expect(formatDay("2026-12-31", "short")).toBe("31 Dec")
    expect(formatDay("2026-12-31", "weekday-short")).toBe("Thu 31 Dec")
  })

  it("writes September as Sep, not the en-GB Sept", () => {
    expect(formatDay("2026-09-05", "short")).toBe("5 Sep")
  })

  it("puts an instant after midnight in Nairobi on the next day and year", () => {
    // 01:30 on Friday 1 January in Nairobi
    expect(formatDay("2026-12-31T22:30:00.000Z", "weekday")).toBe("Fri 1 Jan 2027")
    expect(formatDay(new Date("2026-12-31T22:30:00.000Z"))).toBe("1 January 2027")
  })

  it("keeps 31 December when the night runs into the new year", () => {
    expect(formatDay("2026-12-31T14:00:00.000Z", "weekday")).toBe("Thu 31 Dec 2026")
  })

  it("does not shift a day stored at UTC midnight", () => {
    expect(formatDay("2026-12-31T00:00:00.000Z")).toBe("31 December 2026")
    expect(formatDay(new Date("2026-12-31T00:00:00.000Z"), "short")).toBe("31 Dec")
  })

  it.each(["America/Los_Angeles", "UTC", "Pacific/Kiritimati"])("reads the same with the machine in %s", (tz) => {
    vi.stubEnv("TZ", tz)
    expect(formatDay("2026-12-31", "weekday")).toBe("Thu 31 Dec 2026")
    expect(formatDay("2026-12-31T22:30:00.000Z")).toBe("1 January 2027")
  })

  it.each(["", "soon", "2026-02-30", "2026-13-01"])("gives back %j as it was", (raw) => {
    expect(formatDay(raw)).toBe(raw)
    expect(formatDay(raw, "weekday")).toBe(raw)
  })

  it("gives nothing for an invalid Date", () => {
    expect(formatDay(new Date("nope"))).toBe("")
  })
})

describe("formatMonth", () => {
  it("writes the month and year, long or short", () => {
    expect(formatMonth("2026-11-28")).toBe("November 2026")
    expect(formatMonth("2026-11-28", "short")).toBe("Nov 2026")
  })
  it("gives nothing for a date it cannot read", () => {
    expect(formatMonth("soon")).toBe("")
  })
})

describe("tieTime", () => {
  const plain = (text: string) => text.replaceAll("\u00a0", "_")
  it("keeps a clock time and a day from splitting across lines, and changes no word", () => {
    const stored = "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT"
    expect(plain(tieTime(stored))).toBe("5_PM Thu_31_Dec to 8_AM Fri_1_Jan_EAT")
    expect(tieTime(stored).replaceAll("\u00a0", " ")).toBe(stored)
  })
  it("leaves a time with nothing to tie as it was", () => {
    expect(tieTime("17:00")).toBe("17:00")
  })
})

describe("timeNamesDay", () => {
  it("is true when the stored time already names the event's day", () => {
    expect(timeNamesDay("5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT", "2026-12-31")).toBe(true)
  })
  it("is false for a plain time or another day", () => {
    expect(timeNamesDay("9 AM to 5 PM EAT", "2026-12-31")).toBe(false)
    expect(timeNamesDay("9 AM to 5 PM, until 1 Jan", "2026-12-31")).toBe(false)
    expect(timeNamesDay("11 December talks", "2026-12-01")).toBe(false)
  })
  it("is false when there is no time or no real date", () => {
    expect(timeNamesDay(undefined, "2026-12-31")).toBe(false)
    expect(timeNamesDay("31 Dec", "soon")).toBe(false)
  })
})
