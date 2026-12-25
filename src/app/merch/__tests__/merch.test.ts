import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { FOOTER_EXPLORE, FOOTER_GET_INVOLVED } from "@/components/karibu/footer-links";
import { PRIMARY_NAV, TAB_NAV, SHEET_NAV } from "@/components/karibu/nav-links";
import { impactLabTees, merchEvents } from "@/data/merch";
import { resolveRedirect } from "@/lib/redirects";
import MerchPage, { metadata } from "../page";

describe("Impact Lab merch", () => {
  const html = renderToStaticMarkup(createElement(MerchPage));

  it("renders the two city editions of both designs and no shop", () => {
    expect(html).toContain("Impact Lab merch");
    expect(html).toContain("Exploded build");
    expect(html).toContain("1-bit");
    for (const design of impactLabTees) {
      expect(design.editions.map(edition => edition.city)).toEqual(["Mombasa", "Nairobi"]);
      expect(html).toContain("Design " + design.code);
    }
    expect(html).not.toMatch(/\b(buy|price|cart|checkout|stock|KES|KSh)\b/i);
  });

  it("links directly to team prizes and marks both pending awards", () => {
    expect(html).toContain('href="#winners"');
    expect(html).toContain('id="winners"');
    expect(html).toContain("Claude Impact Lab: Health");
    expect(html).toContain("Nairobi · 28 to 29 November 2026");
    expect(html).toMatch(/Overall champion.*Nanak One.*Records track winner.*One month of Claude Max for each team member/);
    expect(html).toMatch(/Nimmi.*Front desk and outreach.*Prize to be announced/);
    expect(html).toMatch(/Oravi.*Clinical and staffing.*Prize to be announced/);
    expect(html.match(/Prize to be announced/g)).toHaveLength(2);
    expect(html).not.toContain("TBC");
  });

  it("contains only team attributions and no email or phone patterns", () => {
    const source = readFileSync("src/data/merch.ts", "utf8");
    expect(source).not.toMatch(/[^\s"@]+@[^\s"@]+\.[a-z]{2,}/i);
    expect(source).not.toMatch(/(?:\+?\d[\s().-]*){9,}/);
    expect(merchEvents.flatMap(event => event.winners.map(winner => winner.team)))
      .toEqual(["Nanak One", "Nimmi", "Oravi"]);
  });

  it("renders six described, responsive WebPs at their real dimensions", async () => {
    const images = html.match(/<img\b[^>]*>/g) ?? [];
    expect(images).toHaveLength(6);
    for (const design of impactLabTees) {
      for (const photo of [...design.editions, design.sheet]) {
        const img = images.find(tag => tag.includes(encodeURIComponent(photo.image)));
        expect(img).toContain('alt="' + photo.alt + '"');
        expect(photo.alt.trim().length).toBeGreaterThan(30);
        expect(img).toContain("sizes=");
        const info = await sharp(join("public", photo.image)).metadata();
        expect(info.format).toBe("webp");
        expect(info.width).toBeLessThanOrEqual(1600);
        expect(img).toContain('width="' + info.width + '"');
        expect(img).toContain('height="' + info.height + '"');
      }
    }
  });

  it("stays reachable by URL, unindexed and out of discovery surfaces", () => {
    expect(resolveRedirect("/merch")).toBeNull();
    expect(metadata.openGraph?.images).toEqual([expect.objectContaining({ url: "/opengraph-image" })]);
    expect(metadata.robots).toMatchObject({ index: false });
    expect(metadata.alternates?.canonical).toBe("/merch");
    const links = [...PRIMARY_NAV, ...TAB_NAV, ...SHEET_NAV, ...FOOTER_EXPLORE, ...FOOTER_GET_INVOLVED];
    expect(links.some(link => link.href === "/merch")).toBe(false);
    expect(readFileSync("src/app/sitemap.ts", "utf8")).not.toContain("/merch");
  });
});
