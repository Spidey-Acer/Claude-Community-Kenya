import { describe, expect, it } from "vitest";
import { initialsOf } from "../initials";

describe("header initials", () => {
  it("takes the first and last names, one name, or a fallback", () => {
    expect(initialsOf("amina wanjiru otieno")).toBe("AO");
    expect(initialsOf("  Nia ")).toBe("N");
    expect(initialsOf(null)).toBe("Me");
  });
});
