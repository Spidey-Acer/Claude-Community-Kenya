import { describe, expect, it } from "vitest";
import { parseEventDate } from "../kit/event-format";

describe("calendar dates on tickets", () => {
  it.each(["2026-02-29", "2026-04-31", "2026-13-10", "2026-05-01T00:00:00"])("rejects %s", date => {
    expect(parseEventDate(date)).toBeNull();
  });

  it("preserves leap day in local time", () => {
    expect(parseEventDate("2028-02-29")?.getDate()).toBe(29);
  });
});
