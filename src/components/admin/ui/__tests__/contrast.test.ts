import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const css = readFileSync(fileURLToPath(new URL("../admin.css", import.meta.url)), "utf8")
const token = (name: string) => {
  const found = css.match(new RegExp(`--adm-${name}:\\s*(#[0-9a-f]{6})`, "i"))
  if (!found) throw new Error(`missing token --adm-${name}`)
  return found[1]
}
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe("admin token contrast", () => {
  const layers = ["ground", "l1", "l2", "l3"]
  for (const text of ["text", "text-2", "muted", "go", "wait", "fail", "info", "done"]) {
    it(`${text} reads at 4.5:1 or better on every layer`, () => {
      for (const layer of layers) expect(ratio(token(text), token(layer)), layer).toBeGreaterThanOrEqual(4.5)
    })
  }
  it("button ink reads on the green fill", () => {
    expect(ratio(token("on-fill"), token("go-fill"))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(token("on-fill"), token("go"))).toBeGreaterThanOrEqual(4.5)
  })
})
