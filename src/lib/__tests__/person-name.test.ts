import { describe, expect, it } from "vitest"
import { NAME_MESSAGE, personName } from "@/lib/person-name"

const name = personName(1, 100)

describe("a person's name", () => {
  it.each([
    "Wanjiru", "O'Neil", "O’Neil", "Ng'ang'a", "St. John", "St.John", "J. K.", "J.K.", "Dr. A. Otieno", "Dr.Achieng", "A.De Souza",
    "Anne-Marie", "Smith, Jr.", "Wanjiru (Ciru)", "José Muñoz", "Владимир", "محمد", "王小明", "Zoë", "  Kamau  ", "Kamau\n",
  ])("accepts %j", (value) => {
    expect(name.safeParse(value).success).toBe(true)
  })

  it.each([
    "http://spam.example", "HTTPS://x", "Win now www.prize", "Visit spam.com", "spam.co.ke", "bit.ly/3abc", "t.me/offer", "Free money at tinyurl.com/x",
    "claim.xyz today", "go to 10.0.0.1/a", "ｓｐａｍ．ｃｏｍ", "sp<b></b>am.com", "Ann\nBuy now", "Ann\r\nX", "Ann\tX", "Ann\u0000", "Ann\u2028X",
  ])("refuses %j with a plain message", (value) => {
    const result = name.safeParse(value)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe(NAME_MESSAGE)
  })
})
