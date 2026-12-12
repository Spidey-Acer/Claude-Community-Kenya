import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { heroColumns, heroPhotoLabel, windowOf } from "../CoverHero";
import { HERO_PHOTOS } from "../photos";

const list = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("heroColumns", () => {
  it("returns no columns for no photos", () => {
    expect(heroColumns([])).toEqual([]);
  });

  it("deals round-robin so neighbouring photos land in different columns, each photo once", () => {
    const columns = heroColumns(list(6));
    expect(columns).toEqual([["p0", "p3"], ["p1", "p4"], ["p2", "p5"]]);
    expect(heroColumns(list(50)).flat().sort()).toEqual(list(50).sort());
  });

  it("drops empty columns when there are fewer photos than columns", () => {
    expect(heroColumns(list(2))).toEqual([["p0"], ["p1"]]);
  });
});

describe("windowOf", () => {
  it("shows the next slots from the cursor, wrapping round the list", () => {
    expect(windowOf(list(8), 0, 3)).toEqual(["p0", "p1", "p2"]);
    expect(windowOf(list(8), 6, 3)).toEqual(["p6", "p7", "p0"]);
  });

  it("shifting the cursor by one keeps every card but the first, so the frame is seamless", () => {
    const before = windowOf(list(8), 5, 4);
    const after = windowOf(list(8), 6, 4);
    expect(after.slice(0, 3)).toEqual(before.slice(1));
  });

  it("handles a negative cursor (a column drifting the other way) and short lists", () => {
    expect(windowOf(list(8), -1, 3)).toEqual(["p7", "p0", "p1"]);
    expect(windowOf(list(2), 0, 6)).toEqual(["p0", "p1"]);
    expect(windowOf([], 3, 6)).toEqual([]);
  });
});

describe("heroPhotoLabel", () => {
  it("names the event from the generated file name", () => {
    expect(heroPhotoLabel("/x/build-day-007.webp")).toBe("Build Day");
    expect(heroPhotoLabel("/x/impact-lab-health-120.webp")).toBe("Impact Lab: Health");
    expect(heroPhotoLabel("/x/community-433.webp")).toBe("Community meetup");
  });

  it("gives no label for a photo outside the cover set", () => {
    expect(heroPhotoLabel("/x/hero-crowd.webp")).toBeNull();
    expect(heroPhotoLabel("/x/flag-a31.webp")).toBeNull();
  });

  it("labels every registered cover photo", () => {
    for (const src of HERO_PHOTOS) expect(heroPhotoLabel(src), src).not.toBeNull();
  });
});

describe("HERO_PHOTOS", () => {
  it("has no photo twice", () => {
    expect(HERO_PHOTOS.length).toBeGreaterThan(0);
    expect(new Set(HERO_PHOTOS).size).toBe(HERO_PHOTOS.length);
  });

  it("uses only optimized community photos that exist", () => {
    for (const src of HERO_PHOTOS) {
      expect(src).toMatch(/^\/images\/community\/[a-z0-9-]+\.webp$/);
      expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    }
  });
});
