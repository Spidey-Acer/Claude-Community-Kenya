import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const SHEETS = ["../admin.css", "../band.css", "../instruments/instruments.css"]
const css = SHEETS.map((sheet) => readFileSync(fileURLToPath(new URL(sheet, import.meta.url)), "utf8"))
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "")

describe("the admin's style sheets", () => {
  // A container holds its fixed children: on iOS Safari 16 and 17 a dialog opened
  // inside such a panel is drawn inside it, not over the page.
  it("never make a panel a container", () => {
    const containers = [...css.matchAll(/([^{}]+)\{[^{}]*container(?:-type)?\s*:[^{}]*\}/g)].map((m) => m[1].trim())
    expect(containers.length).toBeGreaterThan(0)
    expect(containers.filter((selector) => selector.includes(".adm-panel"))).toEqual([])
  })
})
