import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { register } from "../motion/observer";

describe("progressive reveal", () => {
  it("does not hide server content on the strength of the inline boot script", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).not.toMatch(/\.js \[data-reveal\]\s*\{/);
    expect(css).toContain(".reveal-pending:not(:focus-within)");
    expect(css).toContain("prefers-reduced-motion: no-preference");
    expect(css).toContain("scroll-padding-bottom: calc(var(--spacing-tabs)");
    expect(css).toContain("scroll-padding-top: calc(var(--spacing-header)");
  });

  it("does not require IntersectionObserver on older browsers", () => {
    expect(() => register({} as Element)).not.toThrow();
  });
});
