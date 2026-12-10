/**
 * Footer guard: every footer link is an existing route, and the spec S1 links
 * are all present.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FOOTER_EXPLORE, FOOTER_GET_INVOLVED } from "../footer-links";

describe("footer-links", () => {
  it("carries the spec S1 links", () => {
    expect(FOOTER_GET_INVOLVED.map((link) => link.label)).toEqual([
      "Get involved",
      "FAQ",
      "Code of conduct",
      "Your data",
    ]);
  });

  it.each([...FOOTER_EXPLORE, ...FOOTER_GET_INVOLVED].map((link) => [link.label, link.href]))(
    "%s -> %s is an existing route",
    (_label, href) => {
      const base = join(process.cwd(), "src/app", href);
      const found = existsSync(join(base, "page.tsx"))
        || (existsSync(base) && readdirSync(base).some(
          (e) => e.startsWith("(") && existsSync(join(base, e, "page.tsx")),
        ));
      expect(found).toBe(true);
    },
  );

  it("footer copy is plain English and anchors the no-JS menu target", () => {
    const src = readFileSync("src/components/karibu/KaribuFooter.tsx", "utf8");
    expect(src).not.toMatch(/Karibu\./);
    expect(src).toMatch(/id="site-links"/);
  });
});
