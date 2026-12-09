import { describe, expect, it } from "vitest";
import { flagColumns } from "../PhotoFlag";
import { FLAG_PHOTOS } from "../photos";

describe("flagColumns", () => {
  it("returns no columns for no photos", () => {
    expect(flagColumns([])).toEqual([]);
  });

  it("makes one column of three per photo, with no photo twice in a column", () => {
    const columns = flagColumns(FLAG_PHOTOS);
    expect(columns).toHaveLength(FLAG_PHOTOS.length);
    for (const column of columns) {
      expect(column).toHaveLength(3);
      expect(new Set(column).size).toBe(3);
    }
  });

  it("puts each photo in every row exactly once across the ribbon", () => {
    const columns = flagColumns(FLAG_PHOTOS);
    for (let row = 0; row < 3; row += 1) {
      expect(new Set(columns.map((c) => c[row])).size).toBe(FLAG_PHOTOS.length);
    }
  });
});

describe("FLAG_PHOTOS", () => {
  it("uses only the cleared community photos", () => {
    for (const src of FLAG_PHOTOS) expect(src).toMatch(/^\/images\/community\/[a-z0-9-]+\.webp$/);
  });
});
