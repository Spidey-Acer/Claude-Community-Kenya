import { describe, expect, it } from "vitest"
import { NAME_MESSAGE, personName } from "@/lib/person-name"

const name = personName(1, 100)

describe("a person's name", () => {
  it.each([
    "Wanjiru", "O'Neil", "O’Neil", "Ng'ang'a", "St. John", "St.John", "J. K.", "J.K.", "Dr. A. Otieno", "Dr.Achieng", "A.De Souza",
    "Maria.De Souza", "Dr.De Souza", "Mohamed.Ai", "Anne-Marie", "Smith, Jr.", "Wanjiru (Ciru)", "José Muñoz",
    "Владимир", "محمد", "王小明", "Zoë", "  Kamau  ", "Kamau\n",
  ])("accepts %j", (value) => {
    expect(name.safeParse(value).success).toBe(true)
  })

  it.each([
    "http://spam.example", "HTTPS://x", "Win now www.prize", "bit.ly/3abc", "t.me/offer", "Free money at tinyurl.com/x", "bit<b></b>.ly/x",
    "Ann\nBuy now", "Ann\r\nX", "Ann\tX", "Ann\u0000", "Ann\u2028X",
  ])("refuses %j with a plain message", (value) => {
    const result = name.safeParse(value)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe(NAME_MESSAGE)
  })

  it.each(["a".repeat(100_000), "a.".repeat(50_000)])("refuses a very long name at once", (value) => {
    const started = performance.now()
    expect(name.safeParse(value).success).toBe(false)
    expect(performance.now() - started).toBeLessThan(250)
  })
})
