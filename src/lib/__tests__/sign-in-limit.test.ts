import bcrypt from "bcryptjs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { findUnique, findFirst, compare, logAudit } = vi.hoisted(() => ({
  logAudit: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  compare: vi.fn(async (password: string, hash: string) => password === "right-pass" && hash === "H"),
}))
vi.mock("@/lib/audit-log", () => ({ logAudit, SYSTEM_USER_ID: "system" }))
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

  it("decides on the count each try gets back, so parallel tries cannot all pass", async () => {
    // Ten addresses, ten tries each, all at once: the 10-a-time allowance holds for 60 only.
    const tries = await Promise.all(
      Array.from({ length: 100 }, (_, i) => reserveSignInTry(email, from(`203.0.113.${i % 10}`))),
    )
    expect(tries.filter((one) => one.ok)).toHaveLength(60)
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

  it("a password reset clears the count for that address", async () => {
    await wrong(10)
    await clearSignInTries(email, HOME)
    expect(await attempt("right-pass")).toBe("ok")
  })

  it("says how long to wait and nothing about the account", () => {
    expect(signInErrorMessage("locked-15")).toBe("Too many tries. Try again in 15 minutes, or reset your password.")
    expect(signInErrorMessage("locked-1")).toBe("Too many tries. Try again in 1 minute, or reset your password.")
    expect(signInErrorMessage("credentials")).toBe("Invalid email or password.")
    expect(signInErrorMessage(undefined)).toBe("Invalid email or password.")
  })
})

/** 200 wrong tries, two from each of 100 addresses. */
async function attack() {
  for (let i = 0; i < 100; i++) await wrong(2, from(`203.0.113.${i}`))
}

describe("an account under attack from many addresses", () => {
  it("still lets the owner in from a clean address", async () => {
    await attack()
    expect(await attempt("right-pass")).toBe("ok")
  })

  it("gives each address 3 tries instead of 10", async () => {
    await attack()
    await wrong(3)
    expect(await checkSignIn(email, "right-pass", HOME)).toEqual({ kind: "locked", minutes: 15 })
  })

  it("is not helped by the owner signing in", async () => {
    await attack()
    expect(await attempt("right-pass")).toBe("ok")
    const other = from("198.51.100.9")
    await wrong(3, other)
    expect(await attempt("wrong-pass", other)).toBe("locked")
  })

  it("writes one log line and one audit entry, without the email or an address", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    logAudit.mockClear()
    await attack()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(logAudit).toHaveBeenCalledTimes(1)
    const written = JSON.stringify([warn.mock.calls, logAudit.mock.calls])
    expect(written).toContain("60")
    expect(written).not.toContain(email)
    expect(written).not.toContain("203.0.113")
    warn.mockRestore()
  })
})

describe("the address a try is counted under", () => {
  it("clears only that address on a right password", async () => {
    const other = from("198.51.100.8")
    await wrong(9)
    await wrong(10, other)
    expect(await attempt("right-pass")).toBe("ok")
    expect(await attempt("wrong-pass", other)).toBe("locked")
  })

  it("is the /48 for IPv6", async () => {
    await wrong(5, from("2001:db8:1:1::1"))
    await wrong(5, from("2001:db8:1:ffff::2"))
    expect(await attempt("right-pass", from("2001:db8:1:7::3"))).toBe("locked")
    expect(await attempt("right-pass", from("2001:db8:2::1"))).toBe("ok")
  })
})
