import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as tokens from "../kit/tokens";

const css = readFileSync("src/app/globals.css", "utf8");

describe("type scale", () => {
  it.each([
    ["--text-display", "34px"], ["--text-title", "26px"], ["--text-subtitle", "19px"],
    ["--text-body", "16px"], ["--text-small", "14px"], ["--text-caption", "13px"],
    // UI redesign card standard: 24px cards and panels, 14px controls.
    ["--radius-ctl", "14px"], ["--radius-card", "24px"], ["--radius-panel", "24px"],
  ])("globals.css defines %s as %s", (name, value) => {
    expect(css).toMatch(new RegExp(`${name}:\\s*${value}`));
  });

  it("kit class strings carry no arbitrary text size, no uppercase, no newsreader", () => {
    for (const [name, value] of Object.entries(tokens)) {
      if (typeof value !== "string") continue;
      expect(value, name).not.toMatch(/text-\[\d/);
      expect(value, name).not.toMatch(/\buppercase\b|tracking-\[0\.[12]/);
      expect(value, name).not.toMatch(/font-newsreader/);
    }
  });

  it("buttons and inputs are 52px tall", () => {
    for (const name of ["BTN_PRIMARY", "BTN_OUTLINE", "BTN_QUIET", "BTN_ON_DARK", "BTN_ON_BAND", "INPUT"] as const) {
      expect(tokens[name]).toMatch(/\b(min-h|h)-ctl\b/);
    }
  });

  it("INPUT sets a minimum height, not a fixed one, so textareas keep their rows", () => {
    expect(tokens.INPUT).toMatch(/\bmin-h-ctl\b/);
    expect(tokens.INPUT).not.toMatch(/(^|\s)h-ctl\b/);
  });
});
