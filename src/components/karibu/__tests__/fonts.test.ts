import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { withArrows } from "../kit/arrows";

const layout = readFileSync("src/app/layout.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const face = (name: string) => new RegExp(`const ${name} = \\w+\\(\\{[\\s\\S]*?\\n\\}\\);`).exec(layout)?.[0] ?? "";

describe("fonts", () => {
  it("does not load Newsreader", () => {
    expect(layout).not.toContain("Newsreader");
    expect(css).not.toMatch(/newsreader/i);
  });

  it("keeps IBM Plex Sans, unpreloaded, as the text face of admin, judge and dashboard", () => {
    expect(face("ibmPlexSans")).toContain("preload: false");
    expect(css.match(/--font-sans: var\(--font-ibm-plex-sans\)/g)).toHaveLength(2);
  });

  it("no component asks for a face that is not loaded", { timeout: 30_000 }, () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(tsx?|css)$/.test(file) && !file.includes("__tests__"))
      .map((file) => `src/${file}`);
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((file) => readFileSync(file, "utf8").includes("font-newsreader"))).toEqual([]);
  });

  it("preloads the upright display face and leaves the italic until a page shows it", () => {
    expect(face("fraunces")).toContain('variable: "--font-display"');
    expect(face("fraunces")).not.toMatch(/italic|preload: false/);
    expect(face("frauncesItalic")).toContain('style: "italic"');
    expect(face("frauncesItalic")).toContain("preload: false");
  });

  it("never lets the browser fake a slant on the public pages", () => {
    expect(/\.karibu \{[^}]*\}/.exec(css)?.[0]).toContain("font-synthesis-style: none");
  });
});

describe("withArrows", () => {
  it("leaves plain text alone", () => {
    expect(withArrows("Notes")).toBe("Notes");
  });
  it("draws the arrow and keeps the character for a screen reader", () => {
    const html = renderToStaticMarkup(createElement("p", null, withArrows("Idea → app")));
    expect(html).toMatch(/Idea <svg[^>]*aria-hidden="true"/);
    expect(html).toContain('<span class="sr-only">→</span> app');
  });
});
