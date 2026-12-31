/**
 * Paints the countdown's cloth and the midnight burst on a 2D canvas.
 *
 * The cloth is a kanga in the community card's own print: a border of patterned
 * squares (pindo) round a plain field (mji), where the clock sits. At midnight
 * the same squares tear loose, so the confetti is the cloth. A plain 2D canvas
 * does it all, because the projector laptop may have no WebGL to offer.
 */

import { drawTile } from "../attending/card-patterns";
import { clay, ink, ivory, oat, type Dyes } from "../attending/cloth-colours";
import {
  poseAt, random, tearCloth, throwConfetti, type Box, type ClothPiece, type Confetti,
} from "./burst";

type Ctx = CanvasRenderingContext2D;

export interface Scene {
  width: number;
  height: number;
  /** The printed cloth, as it hangs with no wind. */
  print: HTMLCanvasElement;
  /** The other side of every square, patterned all over: it shows as a torn square turns. */
  lining: HTMLCanvasElement;
  /** Where it hangs on the canvas. */
  cloth: Box;
  torn: ClothPiece[];
  confetti: Confetti[];
  puff: HTMLCanvasElement;
}

const DYES: Dyes = [ink, clay, ivory];
/** The two motifs of the border, and the one in its corners. */
const BORDER = [{ motif: 0, turn: 0, order: 0 }, { motif: 2, turn: 0, order: 4 }] as const;
const CORNER = { motif: 2, turn: 0, order: 1 } as const;
const PAPERS = [clay, ivory, oat, "#E6906F", "#F2B35D"] as const;
const FULL_TURN = Math.PI * 2;

/** An odd number of squares on each side, so both motifs meet every corner the same way. */
function odd(n: number): number {
  const whole = Math.max(5, Math.round(n));
  return whole % 2 ? whole : whole + 1;
}

/** How many squares the cloth is printed and torn into. */
export function clothGrid(width: number, height: number): { cols: number; rows: number } {
  const square = Math.min(width, height) * (width > height ? 0.118 : 0.135);
  return { cols: odd(width / square), rows: odd(height / square) };
}

function sheet(width: number, height: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2D canvas");
  return { canvas, ctx };
}

function printCloth(width: number, height: number, cols: number, rows: number): HTMLCanvasElement {
  const { canvas, ctx } = sheet(width, height);
  const x = (i: number) => Math.round((i * canvas.width) / cols);
  const y = (i: number) => Math.round((i * canvas.height) / rows);
  ctx.fillStyle = clay;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const sides = Number(row === 0 || row === rows - 1) + Number(col === 0 || col === cols - 1);
      if (sides === 0) continue;
      const box = { x: x(col), y: y(row), width: x(col + 1) - x(col), height: y(row + 1) - y(row) };
      drawTile(ctx, box, sides === 2 ? CORNER : BORDER[(row + col) % 2], DYES);
    }
  }
  // The two lines a kanga draws between its border and its field.
  const line = Math.max(2, Math.min(x(1), y(1)) * 0.07);
  const field = { x: x(1), y: y(1), width: x(cols - 1) - x(1), height: y(rows - 1) - y(1) };
  for (const [colour, inset] of [[ink, 0.5], [ivory, 1.5]] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = line;
    const by = line * inset;
    ctx.strokeRect(field.x + by, field.y + by, field.width - by * 2, field.height - by * 2);
  }
  // A pale hem, or the dark squares would melt into the night behind the cloth.
  ctx.strokeStyle = ivory;
  ctx.lineWidth = line;
  ctx.strokeRect(line / 2, line / 2, canvas.width - line, canvas.height - line);
  return canvas;
}

/** One pattern to a square, so a plain square from the field turns over to print. */
function printLining(width: number, height: number, cols: number, rows: number): HTMLCanvasElement {
  const { canvas, ctx } = sheet(width, height);
  const next = random(12);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = Math.round((col * canvas.width) / cols);
      const y = Math.round((row * canvas.height) / rows);
      const box = {
        x, y,
        width: Math.round(((col + 1) * canvas.width) / cols) - x,
        height: Math.round(((row + 1) * canvas.height) / rows) - y,
      };
      drawTile(ctx, box, { motif: Math.floor(next() * 6), turn: 0, order: Math.floor(next() * 6) }, DYES);
    }
  }
  return canvas;
}

function printPuff(): HTMLCanvasElement {
  const { canvas, ctx } = sheet(128, 128);
  const smoke = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  smoke.addColorStop(0, "rgb(250 249 245 / 90%)");
  smoke.addColorStop(0.45, "rgb(246 232 220 / 45%)");
  smoke.addColorStop(1, "rgb(230 144 111 / 0%)");
  ctx.fillStyle = smoke;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}

/** `foot` is the strip kept clear below the cloth, for the page's own bar. */
export function buildScene(width: number, height: number, pieces: number, foot = 0): Scene {
  const hang = Math.max(8, Math.min(width, height) * 0.028);
  const cloth = {
    x: hang, y: hang,
    width: Math.max(1, Math.round(width - hang * 2)),
    height: Math.max(1, Math.round(height - foot - hang * 2)),
  };
  const { cols, rows } = clothGrid(cloth.width, cloth.height);
  return {
    width, height, cloth,
    print: printCloth(cloth.width, cloth.height, cols, rows),
    lining: printLining(cloth.width, cloth.height, cols, rows),
    torn: tearCloth(cloth, cols, rows),
    confetti: throwConfetti(width, height, pieces, PAPERS.length),
    puff: printPuff(),
  };
}

const FOLDS = [
  { waves: 1.35, period: 5.2, start: 0.1, share: 0.56 },
  { waves: 2.7, period: 3.9, start: 0.55, share: 0.3 },
  { waves: 5.1, period: 2.7, start: 0.3, share: 0.14 },
] as const;

/** The height of the cloth at `u` (0 to 1 across), and which way it leans there. */
function fold(u: number, time: number): { lift: number; lean: number } {
  let lift = 0;
  let lean = 0;
  for (const { waves, period, start, share } of FOLDS) {
    const at = FULL_TURN * (waves * u - time / period + start);
    lift += share * Math.sin(at);
    lean += share * Math.cos(at) * (waves / 3);
  }
  return { lift, lean };
}

/**
 * The cloth hanging in a breeze, drawn in upright slices. `wind` is 0 for still,
 * 1 for a calm evening and more as midnight comes near.
 */
export function paintCloth(ctx: Ctx, scene: Scene, time: number, wind: number) {
  const { print, cloth, width, height } = scene;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, width, height);
  const slices = Math.min(240, Math.ceil(cloth.width / 6));
  const swing = cloth.y * 0.8 * Math.min(1, wind);
  for (let i = 0; i < slices; i++) {
    const from = Math.round((i * cloth.width) / slices);
    const wide = Math.round(((i + 1) * cloth.width) / slices) - from;
    const { lift, lean } = fold(from / cloth.width, time);
    // Pinned along the top, so the lower hem swings furthest.
    const top = cloth.y + swing * lift * 0.35;
    const tall = cloth.height + swing * lift * 0.65;
    ctx.drawImage(print, from, 0, wide, cloth.height, cloth.x + from, top, wide, tall);
    const light = Math.max(-1, Math.min(1, lean)) * Math.min(1.6, wind);
    if (Math.abs(light) < 0.02) continue;
    ctx.fillStyle = light > 0 ? `rgb(255 244 230 / ${(light * 0.13).toFixed(3)})` : `rgb(30 10 0 / ${(-light * 0.2).toFixed(3)})`;
    ctx.fillRect(cloth.x + from, top, wide, tall);
  }
}

function paintTorn(ctx: Ctx, scene: Scene, t: number) {
  const { print, lining, height } = scene;
  for (const piece of scene.torn) {
    const pose = poseAt(piece, t);
    if (!pose || pose.y - piece.height > height) continue;
    const size = 1 - (1 - piece.shrink) * Math.min(1, t / 0.9);
    const { width: w, height: h } = piece;
    ctx.setTransform(1, 0, 0, 1, pose.x, pose.y);
    ctx.rotate(pose.angle);
    ctx.scale(size * pose.facing, size);
    ctx.drawImage(pose.facing < 0 ? lining : print, piece.sx, piece.sy, w, h, -w / 2, -h / 2, w, h);
  }
}

function paintConfetti(ctx: Ctx, scene: Scene, t: number) {
  for (const piece of scene.confetti) {
    const pose = poseAt(piece, t);
    if (!pose || pose.y - piece.size * 2 > scene.height) continue;
    const { size } = piece;
    ctx.setTransform(1, 0, 0, 1, pose.x, pose.y);
    ctx.rotate(pose.angle);
    ctx.scale(pose.facing, 1);
    ctx.fillStyle = PAPERS[piece.colour % PAPERS.length];
    if (piece.shape === "strip") {
      ctx.fillRect(-size * 0.45, -size * 0.9, size * 0.9, size * 1.8);
    } else {
      ctx.beginPath();
      if (piece.shape === "disc") ctx.arc(0, 0, size * 0.62, 0, FULL_TURN);
      else {
        ctx.moveTo(0, -size * 0.8);
        ctx.lineTo(size * 0.8, size * 0.6);
        ctx.lineTo(-size * 0.8, size * 0.6);
      }
      ctx.fill();
    }
  }
}

const PUFFS = 26;
const PUFF_SECONDS = 1.1;

/** The poof: one soft ball of light, then smoke rolling outwards. It flashes once only. */
function paintPuff(ctx: Ctx, scene: Scene, t: number) {
  if (t >= PUFF_SECONDS) return;
  const { width, height, puff } = scene;
  const reach = Math.min(width, height);
  const spread = 1 - Math.exp(-3.4 * t);
  const draw = (x: number, y: number, radius: number, alpha: number) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(puff, x - radius, y - radius, radius * 2, radius * 2);
  };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (t < 0.5) draw(width / 2, height / 2, reach * (0.35 + 1.1 * spread), 1 - t / 0.5);
  const fade = (1 - t / PUFF_SECONDS) ** 1.6;
  for (let i = 0; i < PUFFS; i++) {
    // Two unrelated steps, so the balls fill the space with no ring or spiral to see.
    const angle = i * 2.39996;
    const far = reach * (0.12 + 0.62 * Math.sqrt((i * 0.7549) % 1)) * spread;
    draw(
      width / 2 + Math.cos(angle) * far * Math.min(1.5, Math.max(1, width / height)),
      height / 2 + Math.sin(angle) * far,
      reach * (0.1 + 0.2 * spread + 0.05 * (i % 3)),
      fade * 0.5,
    );
  }
  ctx.globalAlpha = 1;
}

/** The burst, `t` seconds after midnight. `withCloth` is off when there was no cloth to tear. */
export function paintBurst(ctx: Ctx, scene: Scene, t: number, withCloth: boolean) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, scene.width, scene.height);
  if (withCloth) paintTorn(ctx, scene, t);
  paintPuff(ctx, scene, t);
  paintConfetti(ctx, scene, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** The print that fills the four figures of the year: a motif to each, with no ink, which would sink into the night. */
export function printYear(width: number, height: number): string {
  const { canvas, ctx } = sheet(width, height);
  const square = canvas.height / 5;
  const cols = Math.ceil(canvas.width / square);
  const motifs = [1, 0, 3, 5];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < cols; col++) {
      const box = {
        x: Math.round(col * square), y: Math.round(row * square),
        width: Math.ceil(square) + 1, height: Math.ceil(square) + 1,
      };
      const motif = motifs[Math.min(3, Math.floor((col * 4) / cols))];
      drawTile(ctx, box, { motif, turn: 0, order: 0 }, [clay, ivory, oat]);
    }
  }
  return canvas.toDataURL("image/png");
}
