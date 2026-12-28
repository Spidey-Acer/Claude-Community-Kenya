import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Peter's rule, for everyone: never say the night is full, and no word about a waitlist. */
describe("dashboard wording", () => {
  it.each(["src/components/member/NextEventCard.tsx", "src/lib/member/next-step.ts"])("%s shows neither", (file) => {
    const code = readFileSync(join(process.cwd(), file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/"Full"|is full|waitlist/i);
  });
});
