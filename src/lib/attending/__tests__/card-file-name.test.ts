import { describe, expect, it } from "vitest"
import { cardFileName } from "../card-file-name"
import type { ClothCard } from "../compose-cloth"

const card: ClothCard = { design: "kanga", size: "portrait", name: "Bo", line: "Spending New Year’s Eve building" }

describe("cardFileName", () => {
  it("is plain, and never holds the guest's name", () => {
    expect(cardFileName("finale", card)).toBe("finale-kanga-portrait-spending-new-year-s-eve-building-1.jpg")
  })
  it("changes with the design, size, line, colours and pattern", () => {
    const all = [card, { ...card, design: "name-cloth" }, { ...card, size: "story" }, { ...card, line: "Niko ndakas" }, { ...card, mix: 2 }, { ...card, shuffle: 4 }] as ClothCard[]
    expect(new Set(all.map((c) => cardFileName("finale", c))).size).toBe(all.length)
  })
})
