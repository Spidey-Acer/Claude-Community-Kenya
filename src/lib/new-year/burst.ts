/**
 * The midnight burst as sums: which pieces fly, and where each one is `t`
 * seconds after midnight. No canvas and no clock, so any instant can be drawn or
 * tested alone, and a dropped frame never changes where a piece lands.
 */

/** After this many seconds every piece has left the screen. */
export const BURST_SECONDS = 24;

export type Shape = "strip" | "disc" | "triangle";

export interface Piece {
  /** Seconds after midnight that it sets off. */
  delay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Air resistance: how fast the throw is spent. */
  drag: number;
  /** The speed it settles to as it falls. */
  fall: number;
  sway: number;
  swaySpeed: number;
  turn: number;
  flip: number;
  phase: number;
}

export interface ClothPiece extends Piece {
  /** Its place on the cloth, in canvas pixels: the picture it carries. */
  sx: number;
  sy: number;
  width: number;
  height: number;
  /** The share of its size left once it is flying. */
  shrink: number;
}

export interface Confetti extends Piece {
  size: number;
  shape: Shape;
  /** Index into the palette. */
  colour: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Pose {
  x: number;
  y: number;
  angle: number;
  /** 1 flat to the viewer, 0 edge on, negative showing its back. */
  facing: number;
}

/** Small, fast and repeatable (mulberry32): the same burst on every screen in the room. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where a piece is `t` seconds after midnight, or null before it sets off. */
export function poseAt(piece: Piece, t: number): Pose | null {
  const age = t - piece.delay;
  if (age < 0) return null;
  const spent = (1 - Math.exp(-piece.drag * age)) / piece.drag;
  const settle = Math.min(1, age / 1.4);
  return {
    x: piece.x + piece.vx * spent + piece.sway * settle * (Math.sin(piece.swaySpeed * age + piece.phase) - Math.sin(piece.phase)),
    y: piece.y + piece.vy * spent + piece.fall * (age - spent),
    angle: piece.turn * age,
    // Every piece starts flat, so the cloth is whole in the first frame.
    facing: Math.cos(piece.flip * age),
  };
}

/** Cuts the cloth into its printed squares and throws them out from the middle. */
export function tearCloth(cloth: Box, cols: number, rows: number, seed = 2027): ClothPiece[] {
  const next = random(seed);
  const reach = Math.max(cloth.width, cloth.height);
  const middle = { x: cloth.x + cloth.width / 2, y: cloth.y + cloth.height / 2 };
  const pieces: ClothPiece[] = [];
  // Whole pixels, so the squares meet with no gap in the first frame.
  const column = (i: number) => Math.round((i * cloth.width) / cols);
  const line = (i: number) => Math.round((i * cloth.height) / rows);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const sx = column(col);
      const sy = line(row);
      const width = column(col + 1) - sx;
      const height = line(row + 1) - sy;
      const x = cloth.x + sx + width / 2;
      const y = cloth.y + sy + height / 2;
      const angle = Math.atan2(y - middle.y, x - middle.x) + (next() - 0.5) * 0.9;
      const speed = reach * (0.55 + next() * 1.35);
      pieces.push({
        sx, sy, width, height, x, y,
        delay: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - reach * 0.38,
        drag: 2 + next() * 0.8,
        fall: cloth.height * (0.26 + next() * 0.2),
        sway: width * (0.15 + next() * 0.45),
        swaySpeed: 1.6 + next() * 1.6,
        turn: (next() - 0.5) * 5,
        flip: 2.5 + next() * 5,
        phase: next() * Math.PI * 2,
        shrink: 0.42 + next() * 0.3,
      });
    }
  }
  return pieces;
}

const SHAPES: readonly Shape[] = ["strip", "strip", "disc", "triangle"];
/** Pairs of cannons, one in each lower corner. */
const VOLLEYS = [0.7, 2.3, 4.2, 6.6, 9.2] as const;

/** Confetti from the middle at midnight, then from the corners, then a slow rain. */
export function throwConfetti(width: number, height: number, count: number, colours: number, seed = 1): Confetti[] {
  const next = random(seed);
  const unit = Math.min(width, height);
  const size = Math.max(unit * 0.016, Math.sqrt(width * height) * 0.0105);
  const paper = () => ({
    size: size * (0.65 + next() * 0.9),
    shape: SHAPES[Math.floor(next() * SHAPES.length)],
    colour: Math.floor(next() * colours),
    fall: height * (0.13 + next() * 0.12),
    sway: unit * (0.01 + next() * 0.035),
    swaySpeed: 1.4 + next() * 2,
    turn: (next() - 0.5) * 7,
    flip: 3 + next() * 7,
    phase: next() * Math.PI * 2,
  });
  const middle = Math.round(count * 0.32);
  const rain = Math.round(count * 0.18);
  const perCannon = Math.floor((count - middle - rain) / (VOLLEYS.length * 2));
  const pieces: Confetti[] = [];

  for (let i = 0; i < middle; i++) {
    const angle = next() * Math.PI * 2;
    const speed = Math.max(width, height) * (0.3 + next() * 1.5);
    pieces.push({
      ...paper(), delay: next() * 0.06, drag: 1.9 + next() * 0.9,
      x: width / 2, y: height * 0.48,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - height * 0.5,
    });
  }
  for (const delay of VOLLEYS) {
    for (const side of [0, 1]) {
      for (let i = 0; i < perCannon; i++) {
        const drag = 1.25 + next() * 0.5;
        const inward = side ? -1 : 1;
        pieces.push({
          ...paper(), delay: delay + next() * 0.16, drag,
          x: side ? width * 1.01 : width * -0.01, y: height * 1.01,
          vx: inward * width * drag * (0.06 + next() * 0.62),
          vy: -height * drag * (0.62 + next() * 0.62),
        });
      }
    }
  }
  for (let i = 0; i < rain; i++) {
    pieces.push({
      ...paper(), delay: 1.2 + next() * 11, drag: 2,
      x: next() * width, y: -size * 2,
      vx: 0, vy: 0,
    });
  }
  return pieces;
}
