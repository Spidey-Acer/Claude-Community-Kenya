import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUEST_RESOURCES } from "../guest-resources";

describe("guest resources", () => {
  it("are 4 to 6 pages that exist", () => {
    expect(GUEST_RESOURCES.length).toBeGreaterThanOrEqual(4);
    expect(GUEST_RESOURCES.length).toBeLessThanOrEqual(6);
    for (const { href } of GUEST_RESOURCES) expect(existsSync(join(process.cwd(), "src/app", href, "page.tsx")), href).toBe(true);
  });
});
