/**
 * Cloudflare's published address ranges, copied on 2026-12-25 from
 * https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6
 *
 * If Cloudflare adds a range before this list is updated, visitors arriving
 * through it are identified by Cloudflare's address (shared limits, as before
 * this list existed). Nothing becomes forgeable. A range Cloudflare drops must
 * be removed here, since its next holder would be believed.
 * `npm run verify:cloudflare-ranges` compares this list with the published one.
 */
import { parseIpv4, parseIpv6 } from "@/lib/attending/ip-bucket"

export const CLOUDFLARE_RANGES: readonly string[] = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
]

/** 16-bit groups: two for IPv4 (and IPv4-mapped IPv6), eight for IPv6. */
function toGroups(address: string): number[] | null {
  const ipv4 = parseIpv4(address)
  if (ipv4) {
    const [a, b, c, d] = ipv4.split(".").map(Number)
    return [(a << 8) | b, (c << 8) | d]
  }
  const groups = parseIpv6(address)
  if (!groups) return null
  const isMapped = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff
  return isMapped ? groups.slice(6) : groups
}

const PARSED_RANGES = CLOUDFLARE_RANGES.map((range) => {
  const [base, bits] = range.split("/")
  return { groups: toGroups(base) ?? [], bits: Number(bits) }
})

export function isCloudflareAddress(address: string): boolean {
  const groups = toGroups(address)
  if (!groups) return false
  return PARSED_RANGES.some(
    (range) =>
      range.groups.length === groups.length &&
      range.groups.every((group, i) => {
        const compared = Math.min(16, Math.max(0, range.bits - i * 16))
        return group >> (16 - compared) === groups[i] >> (16 - compared)
      }),
  )
}
