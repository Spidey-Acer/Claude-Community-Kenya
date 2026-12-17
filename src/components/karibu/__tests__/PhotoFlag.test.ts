import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { flagColumns } from "../PhotoFlag";
import { FLAG_PHOTOS } from "../photos";

const list = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("flagColumns", () => {
  it("returns no columns for no photos", () => {
    expect(flagColumns([])).toEqual([]);
  });

  it("gives a short list one column per photo, with no photo twice in a column", () => {
    const photos = list(16);
    const columns = flagColumns(photos);
    expect(columns).toHaveLength(16);
    for (const column of columns) expect(new Set(column).size).toBe(3);
    for (let row = 0; row < 3; row += 1) expect(new Set(columns.map((c) => c[row])).size).toBe(16);
  });

  it("keeps a depleted ribbon wide enough with only the remaining visible photos", () => {
    const columns = flagColumns(list(4));
    expect(columns).toHaveLength(16);
    expect(new Set(columns.flat())).toEqual(new Set(list(4)));
  });

  it("shows every photo exactly once when the list fills 16 columns of 3", () => {
    const columns = flagColumns(list(48));
    expect(columns).toHaveLength(16);
    expect(columns.flat().sort()).toEqual(list(48).sort());
  });

  it("keeps a longer list's columns free of repeats", () => {
    const columns = flagColumns(list(50));
    expect(columns).toHaveLength(17);
    for (const column of columns) expect(new Set(column).size).toBe(3);
    expect(new Set(columns.flat()).size).toBe(50);
  });
});

describe("FLAG_PHOTOS", () => {
  it("fills all 48 tiles using one file for the two crowd slots", () => {
    expect(FLAG_PHOTOS).toHaveLength(48);
    expect(new Set(FLAG_PHOTOS).size).toBe(47);
    expect(FLAG_PHOTOS.filter((src) => src.endsWith("/crowd-nairobi.webp"))).toHaveLength(2);
    expect(flagColumns(FLAG_PHOTOS)).toHaveLength(16);
  });

  it("uses only optimized community photos that exist", () => {
    for (const src of FLAG_PHOTOS) {
      expect(src).toMatch(/^\/images\/community\/[a-z0-9-]+\.webp$/);
      expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    }
  });
});
