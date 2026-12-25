import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { generateMetadata } from "../season/[slug]/page";
import { generateMetadata as seasonIndexMetadata } from "../season/page";
import { seasonIndexTarget } from "@/lib/seasons/queries";
import { metadata as home } from "../page";
import { metadata as reports } from "../reports/page";
import { metadata as join } from "../join/page";
import { metadata as involved } from "../get-involved/page";
import { metadata as submit } from "../showcase/submit/layout";
import { metadata as blog } from "../blog/page";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

describe("public metadata", () => {
  it("uses the complete home title without applying the brand suffix again", () => {
    expect(home.title).toEqual({ absolute: "Claude Community Kenya — Build with Claude AI" });
  });

  it("points the season index canonical at the current redirect destination", () => {
    expect(seasonIndexMetadata().alternates?.canonical).toBe(`${SITE_CONFIG.url}${seasonIndexTarget()}`);
  });

  it.each([join, involved, blog, submit])("leaves the brand suffix to the layout", metadata => {
    expect(metadata.title).toBeTruthy();
    expect(metadata.title).not.toContain(SITE_CONFIG.name);
  });

  it("shares the canonical page for reports and seasons", async () => {
    const season = await generateMetadata({ params: Promise.resolve({ slug: "kenya-ships-2026" }) });
    for (const page of [reports, season]) {
      expect(new URL(String(page.openGraph?.url), SITE_CONFIG.url).href).toBe(page.alternates?.canonical);
      expect(page.openGraph?.description).toBe(page.description);
    }
  });

  it.each([join, involved, blog, submit, reports])("preserves the community share image on inner pages", page => {
    expect(page.openGraph?.images).toEqual([COMMUNITY_SHARE_IMAGE]);
  });

  it("keeps optional typefaces out of the preload set", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    for (const face of ["jetbrainsMono = JetBrains_Mono", "ibmPlexSans = IBM_Plex_Sans", "frauncesItalic = Fraunces"]) {
      expect(layout.split(face + "({")[1].split("});")[0]).toContain("preload: false");
    }
  });
});
