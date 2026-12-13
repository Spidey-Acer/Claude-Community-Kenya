/**
 * A bee's flight between points: it drifts side to side, and once on each leg it flies a small loop.
 * Deterministic (no randomness), so the server and client draw the same line.
 */
type P = { x: number; y: number };

export function beePath(points: P[], opts: { wobble?: number; loop?: number } = {}): string {
  const wobble = opts.wobble ?? 38;
  const loopR = opts.loop ?? 26;
  const out: P[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len; // along the leg
    const nx = -uy, ny = ux; // across the leg
    const side = i % 2 === 0 ? 1 : -1;
    const loopAt = 0.56;
    const steps = Math.max(60, Math.round(len / 6));
    for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
      const t = s / steps;
      const env = Math.sin(Math.PI * t); // calm at both ends
      const drift = (Math.sin(t * Math.PI * 2.6 + i) * 0.75 + Math.sin(t * Math.PI * 5.3 + 1.7 * i) * 0.25) * wobble * env * side;
      let x = a.x + dx * t + nx * drift;
      let y = a.y + dy * t + ny * drift;
      // One loop-the-loop per leg, eased in and out.
      const w = 0.12;
      const k = (t - (loopAt - w)) / (2 * w);
      if (k > 0 && k < 1) {
        const e = k * k * (3 - 2 * k);
        const th = e * Math.PI * 2;
        const r = loopR * Math.sin(Math.PI * k) ** 0.5;
        x += (Math.sin(th) * ux - (1 - Math.cos(th)) * nx * side) * r;
        y += (Math.sin(th) * uy - (1 - Math.cos(th)) * ny * side) * r;
      }
      out.push({ x, y });
    }
  }
  return out.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
}
