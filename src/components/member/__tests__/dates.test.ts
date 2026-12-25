import { describe, expect, it } from "vitest";
import { deadlineLabel, eventDateLabel } from "../dates";

describe("member dates", () => {
  it("writes a deadline the way people say it, in Nairobi time", () => {
    expect(deadlineLabel(new Date("2026-12-31T14:00:00Z"))).toBe("Thursday 31 December, 5 PM");
    expect(deadlineLabel(new Date("2026-12-31T14:30:00Z"))).toBe("Thursday 31 December, 5:30 PM");
  });
  it("turns a stored event date into words and leaves other text alone", () => {
    expect(eventDateLabel("2026-12-31")).toBe("Thursday 31 December");
    expect(eventDateLabel("Sample dates")).toBe("Sample dates");
  });
});
