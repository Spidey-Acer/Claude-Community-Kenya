import { describe, expect, it } from "vitest"
import { eventEnd } from "@/lib/event-dates"

const nairobi = (local: string) => new Date(`${local}:00+03:00`)

describe("every time text on the public events list, 25 Dec 2026", () => {
  it.each([
    ["2026-12-31", "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT", "2027-01-01T08:00"],
    ["2026-11-28", "5 PM Sat 28 Nov to 8 AM Sun 29 Nov EAT", "2026-11-29T08:00"],
    ["2026-11-26", "4 PM to 7 PM EAT", "2026-11-26T19:00"],
    ["2026-11-15", "2 PM to 5 PM EAT", "2026-11-15T17:00"],
    ["2026-10-31", "9 AM to 6 PM EAT", "2026-10-31T18:00"],
    ["2026-10-24", "2:00 PM - 7:00 PM", "2026-10-24T19:00"],
    ["2026-10-20", "3:00 PM - 7:00 PM", "2026-10-20T19:00"],
    ["2026-10-16", "3:00 PM - 9:00 PM", "2026-10-16T21:00"],
    ["2026-09-19", "5:00 PM Saturday to 8:00 AM Sunday", "2026-09-20T00:00"],
    ["2026-09-02", "8:30 AM - 6:30 PM", "2026-09-02T18:30"],
    ["2026-08-29", "2:00 PM - 5:00 PM", "2026-08-29T17:00"],
    ["2026-08-21", "8:30 AM - 1:30 PM", "2026-08-21T13:30"],
    ["2026-07-25", "5:00 PM - 6:00 AM", "2026-07-26T00:00"],
    ["2026-05-23", "9:00 AM - 5:00 PM", "2026-05-23T17:00"],
    ["2026-04-29", "5:00 PM - 8:00 PM", "2026-04-29T20:00"],
    ["2026-03-27", "4:00 PM", "2026-03-28T00:00"],
    ["2026-03-20", "3:00 PM -6:00 PM", "2026-03-20T18:00"],
    ["2026-02-28", "10:00 AM - 1:00 PM EAT", "2026-02-28T13:00"],
    ["2026-02-20", "2:00 PM - 5:00 PM EAT", "2026-02-20T17:00"],
  ])("%s, %s", (date, time, end) => {
    expect(eventEnd(date, time)).toEqual(nairobi(end))
  })
})

describe("the ways a person writes the Finale's end", () => {
  it.each([
    "5 PM Thu 31 Dec - 8 AM Fri 1 Jan EAT",
    "5 PM Thu 31 Dec – 8 AM Fri 1 Jan",
    "5 PM Thu 31 Dec — 8 AM Fri 1 Jan",
    "5 PM Thu 31 Dec till 8 AM Fri 1 Jan",
    "5 PM Thu 31 Dec until 8 AM Fri 1 Jan",
    "5 PM to 8 a.m. Fri 1 Jan",
    "5 PM to 8 a.m 1 Jan",
    "5 PM to 8:00 AM Fri 1 Jan",
    "17:00 to 08:00 Fri 1 Jan",
    "17:00-08:00, Friday 1 January EAT",
    "5 PM to 8 AM Jan 1",
    "5 PM to 8 AM Fri, Jan 1",
    "5 PM to 8 AM January 1st",
    "5 PM to 8 AM 1 January",
    "5 PM Thursday 31 December to 8 AM Friday 1 January",
    "5 PM to 8 AM on Friday, 1st January",
    "5 PM - 11 PM 31 Dec, then to 8 AM 1 Jan",
  ])("reads %s", (time) => {
    expect(eventEnd("2026-12-31", time)).toEqual(nairobi("2027-01-01T08:00"))
  })

  it.each([
    "5 PM to 8 AM Fri",
    "8 AM to 25:00 1 Jan",
    "5 PM to 8 AM Jan 2027",
    "5 PM to 8 AM Dec 30",
  ])("ends with its day for %s", (time) => {
    expect(eventEnd("2026-12-31", time)).toEqual(nairobi("2027-01-01T00:00"))
  })
})

it.each(["5-8 pm", "5 PM - 8 PM"])("ends %s on its own day at 8 PM", (time) => {
  expect(eventEnd("2026-12-31", time)).toEqual(nairobi("2026-12-31T20:00"))
})
