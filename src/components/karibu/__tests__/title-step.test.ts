import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { titleStep } from "../kit/title-step";

describe("titleStep", () => {
  it("leaves a short title at full size", () => {
    expect(titleStep("Kenya Ships 2026")).toBeUndefined();
  });
  it("steps down as the title gets longer", () => {
    expect(titleStep("x".repeat(45))).toBe("long");
    expect(titleStep("x".repeat(67))).toBe("longer");
    expect(titleStep("x".repeat(91))).toBe("longest");
  });
  it("has a phone size in globals.css for every step", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    for (const step of ["long", "longer", "longest"]) expect(css).toContain(`h1[data-title="${step}"]`);
  });
});
