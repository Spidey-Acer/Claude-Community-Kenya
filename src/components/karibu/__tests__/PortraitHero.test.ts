import { describe, expect, it } from "vitest";
import { heroColumns } from "../PortraitHero";

const list = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("heroColumns", () => {
  it("returns no columns for no photos", () => {
    expect(heroColumns([])).toEqual([]);
  });

  it("deals 48 photos into three columns of 16, each photo once", () => {
    const columns = heroColumns(list(48));
    expect(columns.map((c) => c.length)).toEqual([16, 16, 16]);
    expect(columns.flat().sort()).toEqual(list(48).sort());
  });

  it("deals round-robin so neighbouring photos land in different columns", () => {
    const columns = heroColumns(list(6));
    expect(columns).toEqual([["p0", "p3"], ["p1", "p4"], ["p2", "p5"]]);
  });

  it("drops empty columns when there are fewer photos than columns", () => {
    expect(heroColumns(list(2))).toEqual([["p0"], ["p1"]]);
  });
});
