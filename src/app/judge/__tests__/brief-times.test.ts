/** The built-in brief is read on any event's night, so it may not carry one night's clock. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JudgeBrief } from "../JudgeBrief";

const brief = (extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(JudgeBrief, { tracks: [], criteria: [], judges: [], copy: null, pitchSeconds: 300, ...extra }),
  );

describe("judges' brief", () => {
  it("names no clock time, month or old clip on its own", () => {
    expect(brief()).not.toMatch(/\b\d{1,2}:\d{2}\b|July|Saturday|Sunday/);
  });
  it("takes the minutes for each team from the pitch timer's setting", () => {
    expect(brief({ pitchSeconds: 120 })).toContain("2 minutes per team");
  });
  it("gives the deadline, format and ground rules only from the event record", () => {
    const html = brief({
      night: { closeAt: "2027-01-01T03:00:00Z", formatNote: "Build overnight.", groundRules: "Sleep in shifts." },
    });
    expect(html).toContain("Friday 1 January, 6 AM");
    expect(html).toContain("Build overnight.");
    expect(html).toContain("Sleep in shifts.");
  });
});
