import bcrypt from "bcryptjs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { findUnique, findFirst, compare } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  compare: vi.fn(async (password: string, hash: string) => password === "right-pass" && hash === "H"),
}))
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique, findFirst } } }))
vi.mock("bcryptjs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("bcryptjs")>()
  return { default: { ...actual.default, compare } }
})

import { checkSignIn, NO_ACCOUNT_HASH } from "@/lib/sign-in"
import { clearSignInTries, reserveSignInTry } from "@/lib/sign-in-limit"
import { signInErrorMessage } from "@/lib/sign-in-message"

const account = (email: string) => ({ id: "u1", email, active: true, passwordHash: "H" })
const from = (address: string) => new Headers({ "x-vercel-forwarded-for": address })
const HOME = from("198.51.100.1")

/** Each test gets its own account, so counts never carry over. */
let n = 0
let email = ""
beforeEach(() => {
  vi.useFakeTimers()
  email = `person${++n}@example.com`
  findUnique.mockImplementation(async () => account(email))
  findFirst.mockResolvedValue(null)
  compare.mockClear()
})
afterEach(() => vi.useRealTimers())

const attempt = async (password: string, headers = HOME, as = email) => (await checkSignIn(as, password, headers)).kind
async function wrong(times: number, headers = HOME) {
  for (let i = 0; i < times; i++) expect(await attempt("wrong-pass", headers)).toBe("refused")
}

describe("sign-in limit per account", () => {
  it("refuses the right password after 10 wrong ones, until the window ends", async () => {
    await wrong(10)
    expect(await checkSignIn(email, "right-pass", HOME)).toEqual({ kind: "locked", minutes: 15 })
    vi.advanceTimersByTime(14 * 60_000)
    expect(await checkSignIn(email, "right-pass", HOME)).toEqual({ kind: "locked", minutes: 1 })
    vi.advanceTimersByTime(61_000)
    expect(await attempt("right-pass")).toBe("ok")
  })

  it("leaves another address working", async () => {
    await wrong(10)
    expect(await attempt("right-pass", from("198.51.100.2"))).toBe("ok")
  })

  it("stops at 60 wrong tries from many addresses in an hour", async () => {
    for (let i = 0; i < 6; i++) await wrong(10, from(`203.0.113.${i}`))
    expect(await checkSignIn(email, "right-pass", from("203.0.113.99"))).toEqual({ kind: "locked", minutes: 60 })
    vi.advanceTimersByTime(61 * 60_000)
    expect(await attempt("right-pass")).toBe("ok")
  })

  it("one stranger at one address cannot lock the account for others", async () => {
    await wrong(10)
    for (let i = 0; i < 100; i++) expect(await attempt("wrong-pass")).toBe("locked")
    expect(await attempt("right-pass", from("198.51.100.3"))).toBe("ok")
  })

  it("counts failures only, and a right password clears the count", async () => {
    for (let i = 0; i < 80; i++) expect(await attempt("right-pass")).toBe("ok")
    await wrong(9)
    expect(await attempt("right-pass")).toBe("ok")
    await wrong(10)
  })

  it("holds against tries sent at the same moment", async () => {
    const tries = await Promise.all(Array.from({ length: 30 }, () => reserveSignInTry(email, HOME)))
    expect(tries.filter((one) => one.ok)).toHaveLength(10)
  })

  it("treats an unknown email the same, with the same password check", async () => {
    findUnique.mockResolvedValue(null)
    await wrong(10)
    expect(compare).toHaveBeenCalledTimes(10)
    expect(compare).toHaveBeenLastCalledWith("wrong-pass", NO_ACCOUNT_HASH)
    expect(await checkSignIn(email, "wrong-pass", HOME)).toEqual({ kind: "locked", minutes: 15 })
    expect(bcrypt.getRounds(NO_ACCOUNT_HASH)).toBe(12)
  })

  it("does not match an account through a database wildcard", async () => {
    findUnique.mockResolvedValue(null)
    findFirst.mockResolvedValue(account("john@example.com"))
    expect(await attempt("right-pass", HOME, "j_hn@example.com")).toBe("refused")
    expect(await attempt("right-pass", HOME, "john@example.com")).toBe("ok")
  })

  it("a password reset clears the counts", async () => {
    for (let i = 0; i < 6; i++) await wrong(10, from(`192.0.2.${i}`))
    await clearSignInTries(email, from("192.0.2.0"))
    expect(await attempt("right-pass", from("192.0.2.0"))).toBe("ok")
  })

  it("says how long to wait and nothing about the account", () => {
    expect(signInErrorMessage("locked-15")).toBe("Too many tries. Try again in 15 minutes, or reset your password.")
    expect(signInErrorMessage("locked-1")).toBe("Too many tries. Try again in 1 minute, or reset your password.")
    expect(signInErrorMessage("credentials")).toBe("Invalid email or password.")
    expect(signInErrorMessage(undefined)).toBe("Invalid email or password.")
  })
})
