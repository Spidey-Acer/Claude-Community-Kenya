import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as tokens from "../kit/tokens";

const css = readFileSync("src/app/globals.css", "utf8");

describe("figures", () => {
  const read = (file: string) => readFileSync(`src/components/karibu/${file}`, "utf8");

  it("has one token for the figure face, defined once", () => {
    expect(css.match(/--font-figure:/g)).toHaveLength(1);
    expect(css).toMatch(/\.figures \{\s*font-family: var\(--font-figure\);\s*font-variant-numeric: lining-nums tabular-nums;/);
  });

  it.each([
    ["objects/Objects.module.css", ".stub {"],
    ["inner/Inner.module.css", ".stub {"],
    ["Home.module.css", ".ticketFace time {"],
    ["Home.module.css", ".numbers dd {"],
  ])("%s sets %s in the figure face and asks for even-width digits", (file, rule) => {
    const source = read(file);
    const at = source.indexOf(`\n${rule}`);
    const block = source.slice(at, source.indexOf("}", at));
    expect(block).toContain("var(--font-figure)");
    expect(block).toContain("tabular-nums");
  });
});

describe("type scale", () => {
  it.each([
    ["--text-display", "1.875rem"], ["--text-title", "1.4375rem"], ["--text-subtitle", "1.0625rem"],
    ["--text-body", ".90625rem"], ["--text-small", "max(13px, .84375rem)"], ["--text-caption", "max(13px, .8125rem)"],
    ["--radius-ctl", "8px"], ["--radius-card", "12px"], ["--radius-panel", "20px"],
  ])("globals.css defines %s as %s", (name, value) => {
    expect(css).toContain(`${name}: ${value};`);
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
