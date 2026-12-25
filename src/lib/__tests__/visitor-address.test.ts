import { describe, expect, it } from "vitest"
import { NextRequest } from "next/server"
import { getRequestMetadata } from "@/lib/audit-log"
import { rateLimit } from "@/lib/rate-limit"
import { isCloudflareAddress } from "@/lib/cloudflare-ranges"
import { visitorAddress } from "@/lib/visitor-address"

const CF_V4 = "104.16.0.1"
const CF_V6 = "2606:4700::6810:1"
const DIRECT = "198.51.100.7"
const VISITOR = "203.0.113.9"

const h = (values: Record<string, string>) => new Headers(values)
const via = (peer: string, claimed: string, extra: Record<string, string> = {}) =>
  h({ "x-vercel-forwarded-for": peer, "cf-connecting-ip": claimed, ...extra })

describe("visitorAddress", () => {
  it("believes cf-connecting-ip from a Cloudflare peer, IPv4 and IPv6", () => {
    expect(visitorAddress(via(CF_V4, VISITOR))).toBe(VISITOR)
    expect(visitorAddress(via(CF_V6, "2001:db8:1:2::9"))).toBe("2001:db8:1:2::9")
    expect(visitorAddress(via(`::ffff:${CF_V4}`, VISITOR))).toBe(VISITOR)
  })

  it("ignores a forged cf-connecting-ip from any other peer", () => {
    expect(visitorAddress(via(DIRECT, VISITOR))).toBe(DIRECT)
    expect(visitorAddress(via("2001:db8::1", VISITOR))).toBe("2001:db8::1")
    expect(visitorAddress(via(`::ffff:${DIRECT}`, VISITOR))).toBe(`::ffff:${DIRECT}`)
    expect(visitorAddress(via("garbage", VISITOR))).toBe("garbage")
  })

  it.each([
    `${VISITOR}, ${DIRECT}`,
    `${VISITOR},`,
    "garbage",
    "",
    "999.1.1.1",
    `${VISITOR}:443`,
    "[2001:db8::1]",
    "2001:db8::1%eth0",
    "¹²³.0.0.1",
    `${VISITOR}.`,
  ])("falls back to the peer when cf-connecting-ip is %j", (claimed) => {
    expect(visitorAddress(via(CF_V4, claimed))).toBe(CF_V4)
  })

  it("uses the peer when cf-connecting-ip is missing or sent twice", () => {
    expect(visitorAddress(h({ "x-vercel-forwarded-for": CF_V4 }))).toBe(CF_V4)
    const twice = via(CF_V4, VISITOR)
    twice.append("cf-connecting-ip", DIRECT)
    expect(visitorAddress(twice)).toBe(CF_V4)
  })

  it("does not believe another zone's Worker, which chooses the header itself", () => {
    expect(visitorAddress(via(CF_V4, VISITOR, { "cf-worker": "attacker.example" }))).toBe(CF_V4)
    expect(visitorAddress(via(CF_V4, VISITOR, { "cf-worker": "claudekenya.org" }))).toBe(VISITOR)
  })

  it("never takes x-forwarded-for over Vercel's header", () => {
    expect(visitorAddress(h({ "x-vercel-forwarded-for": DIRECT, "x-forwarded-for": VISITOR }))).toBe(DIRECT)
  })

  it("behaves as before without Vercel's header, and never believes cf-connecting-ip there", () => {
    expect(visitorAddress(h({ "x-forwarded-for": `${CF_V4}, ${DIRECT}`, "cf-connecting-ip": VISITOR }))).toBe(CF_V4)
    expect(visitorAddress(h({ "x-real-ip": DIRECT }))).toBe(DIRECT)
    expect(visitorAddress(h({ "cf-connecting-ip": VISITOR }))).toBeUndefined()
  })
})

describe("isCloudflareAddress", () => {
  it.each(["173.245.48.0", "173.245.63.255", "172.71.255.255", "131.0.75.255", "2a06:98c7:ffff::1", "2c0f:f248::"])(
    "%s is inside",
    (address) => expect(isCloudflareAddress(address)).toBe(true),
  )
  it.each(["173.245.47.255", "173.245.64.0", "172.72.0.0", "131.0.76.0", "2a06:98c8::", "2606:4701::", "::1", "", "x"])(
    "%j is outside",
    (address) => expect(isCloudflareAddress(address)).toBe(false),
  )
})

describe("what uses the address", () => {
  const request = (headers: Headers) => new NextRequest("http://localhost/x", { headers })
  const limit = (name: string) => ({ name, maxRequests: 1, windowInSeconds: 60 })

  it("audit metadata carries the visitor's full address", () => {
    expect(getRequestMetadata(request(via(CF_V4, "2001:db8:1:2::9"))).ipAddress).toBe("2001:db8:1:2::9")
  })

  it("two visitors behind one Cloudflare machine have their own limit", async () => {
    const config = limit("T_OWN")
    expect((await rateLimit(request(via(CF_V4, VISITOR)), config)).success).toBe(true)
    expect((await rateLimit(request(via(CF_V4, "203.0.113.10")), config)).success).toBe(true)
    expect((await rateLimit(request(via(CF_V4, VISITOR)), config)).success).toBe(false)
  })

  it("an IPv6 visitor is limited by the /64", async () => {
    const config = limit("T_V6")
    expect((await rateLimit(request(via(CF_V4, "2001:db8:1:2::1")), config)).success).toBe(true)
    expect((await rateLimit(request(via(CF_V4, "2001:db8:1:2:ffff::2")), config)).success).toBe(false)
    expect((await rateLimit(request(via(CF_V4, "2001:db8:1:3::1")), config)).success).toBe(true)
  })
})
