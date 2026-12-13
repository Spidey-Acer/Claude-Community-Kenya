// readJudgeSession: the signed judge cookie is honoured for 12 hours from when
// it was issued, checked on the server. The browser's maxAge is only advice; a
// copied cookie value would otherwise work for ever. A cookie with no
// issued-at counts as expired.

import { createHmac } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }))
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => (name === "il_judge" && jar.value ? { value: jar.value } : undefined),
  })),
}))

const SIGNING_KEY = "test-signing-key"
const HOUR = 60 * 60 * 1000
const ISSUED = new Date("2026-12-10T18:00:00Z")
const SESSION = { identity: "name:favor-ruhiu", displayName: "Favor Ruhiu" }

async function load() {
  return import("../judging/judge-access")
}

/** A cookie value signed with the real key but carrying any payload. */
function signedCookie(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const signature = createHmac("sha256", SIGNING_KEY).update(body).digest("base64url")
  return `${body}.${signature}`
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv("AUTH_SECRET", SIGNING_KEY)
  vi.stubEnv("JUDGE_ACCESS_CODE", "5150")
  vi.useFakeTimers()
  vi.setSystemTime(ISSUED)
  jar.value = undefined
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe("judge session max age", () => {
  it("accepts a fresh cookie", async () => {
    const { encodeJudgeSession, readJudgeSession } = await load()
    jar.value = encodeJudgeSession(SESSION)
    vi.setSystemTime(new Date(ISSUED.getTime() + 11 * HOUR))

    expect(await readJudgeSession()).toEqual(SESSION)
  })

  it("refuses a cookie older than 12 hours", async () => {
    const { encodeJudgeSession, readJudgeSession } = await load()
    jar.value = encodeJudgeSession(SESSION)
    vi.setSystemTime(new Date(ISSUED.getTime() + 12 * HOUR + 1000))

    expect(await readJudgeSession()).toBeNull()
  })

  it("refuses a correctly signed cookie that carries no issued-at", async () => {
    const { readJudgeSession } = await load()
    jar.value = signedCookie(SESSION)

    expect(await readJudgeSession()).toBeNull()
  })

  it("refuses a correctly signed cookie whose issued-at is not a number", async () => {
    const { readJudgeSession } = await load()
    jar.value = signedCookie({ ...SESSION, iat: "now" })

    expect(await readJudgeSession()).toBeNull()
  })
})
