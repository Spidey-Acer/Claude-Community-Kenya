import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clay, ink, ivory } from "../../attending/cloth-colours";
import { BURST_SECONDS, poseAt, tearCloth, throwConfetti } from "../burst";

const SCREENS = [["a small phone", 360, 640], ["a phone at 2x", 720, 1480], ["a projector", 1920, 1080]] as const;

describe.each(SCREENS)("the burst on %s", (_, width, height) => {
  const cloth = { x: 10, y: 10, width: width - 20, height: height - 20 };
  const torn = tearCloth(cloth, 7, 9);
  const confetti = throwConfetti(width, height, 500, 5);

  it("starts as the whole cloth, every square flat and in its place", () => {
    for (const piece of torn) {
      const { x, y, angle, facing } = poseAt(piece, 0)!;
      expect([x, y, Math.abs(angle), facing]).toEqual([
        cloth.x + piece.sx + piece.width / 2, cloth.y + piece.sy + piece.height / 2, 0, 1,
      ]);
    }
    expect(torn.reduce((area, p) => area + p.width * p.height, 0)).toBe(cloth.width * cloth.height);
  });

  it("has left the screen when the drawing stops", () => {
    for (const piece of torn) expect(poseAt(piece, BURST_SECONDS)!.y - piece.height).toBeGreaterThan(height);
    for (const piece of confetti) expect(poseAt(piece, BURST_SECONDS)!.y - piece.size * 2).toBeGreaterThan(height);
  });

  it("holds each piece back until its own moment", () => {
    const late = confetti.find((piece) => piece.delay > 1)!;
    expect(poseAt(late, late.delay - 0.01)).toBeNull();
    expect(poseAt(late, late.delay)).toMatchObject({ x: late.x, y: late.y });
  });
});

it("throws the same burst on every screen of one size", () => {
  expect(throwConfetti(800, 600, 300, 5)).toEqual(throwConfetti(800, 600, 300, 5));
});

it("prints the page in the same three dyes as the cloth", () => {
  const css = readFileSync("src/components/karibu/new-year/NewYear.module.css", "utf8");
  for (const [name, dye] of [["cloth", clay], ["night", ink], ["cream", ivory]]) expect(css).toContain(`--${name}: ${dye};`);
});
