import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/headers", () => ({ cookies: vi.fn() }))

import {
  decodeEntrySession,
  editCode,
  editCodeMatches,
  encodeEntrySession,
  ENTRY_SESSION_MAX_AGE_SECONDS,
  eventCode,
  eventCodeMatches,
  spacedCode,
} from "../entry-access"

const NIGHT = "impact-lab-season-finale-2026-12"
const NOW = Date.UTC(2026, 11, 31, 15)

beforeEach(() => vi.stubEnv("AUTH_SECRET", "test-secret"))
afterEach(() => vi.unstubAllEnvs())

describe("codes", () => {
  it("gives a stable eight-digit event code that differs by event", () => {
    expect(eventCode(NIGHT)).toMatch(/^\d{8}$/)
    expect(eventCode(NIGHT)).toBe(eventCode(NIGHT))
    expect(eventCode(NIGHT)).not.toBe(eventCode("another-night"))
    const code = eventCode(NIGHT)
    expect(eventCodeMatches(NIGHT, ` ${code.slice(0, 3)} ${code.slice(3)} `)).toBe(true)
    expect(eventCodeMatches(NIGHT, `${code.slice(0, 4)}-${code.slice(4)}`)).toBe(true)
    expect(spacedCode("12345678")).toBe("1234 5678")
    expect(eventCodeMatches(NIGHT, "")).toBe(false)
  })

  it("says only yes or no, however close a wrong code is", () => {
    const code = eventCode(NIGHT)
    const off = code.slice(0, -1) + ((Number(code.at(-1)) + 1) % 10)
    for (const wrong of [off, code.slice(0, -1), `${code}0`, "00000000"]) expect(eventCodeMatches(NIGHT, wrong)).toBe(false)
  })

  it("gives each builder their own edit code, typed in any case", () => {
    const code = editCode(NIGHT, "p1", "key")
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/)
    expect(editCodeMatches(NIGHT, "p1", "key", code.toLowerCase())).toBe(true)
    expect(editCodeMatches(NIGHT, "p2", "key", code)).toBe(false)
    expect(editCodeMatches(NIGHT, "p1", "a newer key", code)).toBe(false)
  })

  it("refuses to run without a secret rather than sign with an empty one", () => {
    vi.stubEnv("AUTH_SECRET", "")
    vi.stubEnv("CSRF_SECRET", "")
    expect(() => eventCode(NIGHT)).toThrow("AUTH_SECRET")
  })
})

describe("session cookie", () => {
  const raw = () => encodeEntrySession(NIGHT, "p1", "key", NOW)

  it("opens the entry it was made for", () => {
    expect(decodeEntrySession(raw(), NIGHT, NOW)).toEqual({ participantId: "p1", entryKey: "key" })
  })

  it("refuses another event, a tampered value, an old one and rubbish", () => {
    const [, signature] = raw().split(".")
    const forged = Buffer.from(JSON.stringify({ cohort: NIGHT, participantId: "p2", iat: NOW / 1000 })).toString("base64url")
    expect(decodeEntrySession(raw(), "another-night", NOW)).toBeNull()
    expect(decodeEntrySession(`${forged}.${signature}`, NIGHT, NOW)).toBeNull()
    expect(decodeEntrySession(raw(), NIGHT, NOW + (ENTRY_SESSION_MAX_AGE_SECONDS + 1) * 1000)).toBeNull()
    for (const bad of [undefined, "", "x", "a.b"]) expect(decodeEntrySession(bad, NIGHT, NOW)).toBeNull()
  })
})
