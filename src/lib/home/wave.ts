/** One wavelength. Phase is in turns. Cubic Hermite spans share the value
 * and slope at each join, including when two copies meet at the seam. */
export function wavePath(width: number, amplitude: number, phase = 0, baseline = amplitude): string {
  if (![width, amplitude, phase, baseline].every(Number.isFinite) || width <= 0 || amplitude < 0) {
    throw new RangeError("A wave needs finite values, positive width and non-negative amplitude")
  }
  const spans = 8
  const step = width / spans
  const angle = (i: number) => 2 * Math.PI * (i / spans + phase % 1)
  const y = (i: number) => baseline + amplitude * Math.sin(angle(i))
  const slope = (i: number) => amplitude * 2 * Math.PI / spans * Math.cos(angle(i))
  const point = (x: number, height: number) => [x, height].map(v => +v.toFixed(5)).join(" ")
  let path = "M" + point(0, y(0))
  for (let i = 0; i < spans; i++) {
    const a = point((i + 1 / 3) * step, y(i) + slope(i) / 3)
    const b = point((i + 2 / 3) * step, y(i + 1) - slope(i + 1) / 3)
    path += "C" + a + " " + b + " " + point((i + 1) * step, y(i + 1))
  }
  return path
}
