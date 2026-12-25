/**
 * The one place that decides who is calling. The site is Vercel behind
 * Cloudflare, so the address Vercel saw is normally Cloudflare's machine.
 *
 * - `x-vercel-forwarded-for` is the peer. Vercel writes it, a caller cannot.
 *   https://vercel.com/docs/headers/request-headers
 * - `cf-connecting-ip` is believed only when that peer is in Cloudflare's
 *   ranges, the value is exactly one address, and the request was not made by
 *   another zone's Worker (a Worker fetching a host outside Cloudflare chooses
 *   this header itself; Cloudflare names its zone in `cf-worker`).
 *   https://developers.cloudflare.com/fundamentals/reference/http-headers/
 */
import { ipBucketKey, parseIpv4, parseIpv6 } from "@/lib/attending/ip-bucket"
import { isCloudflareAddress } from "@/lib/cloudflare-ranges"

const OWN_ZONE = "claudekenya.org"

/** The visitor's full address, for logs. Undefined when no header names one. */
export function visitorAddress(headers: Headers): string | undefined {
  const peer = headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()
  // No Vercel header means local development or a test.
  if (!peer) {
    return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || undefined
  }
  if (!isCloudflareAddress(peer)) return peer
  const worker = headers.get("cf-worker")
  if (worker !== null && worker !== OWN_ZONE) return peer
  const claimed = headers.get("cf-connecting-ip") ?? ""
  return parseIpv4(claimed) || parseIpv6(claimed) ? claimed : peer
}

/** What limits count by: the IPv4 address, the IPv6 /64, or one shared `unknown`. */
export function visitorLimitKey(headers: Headers): string {
  return ipBucketKey(visitorAddress(headers) ?? "")
}
