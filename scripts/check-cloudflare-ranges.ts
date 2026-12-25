/**
 * Compares src/lib/cloudflare-ranges.ts with what Cloudflare publishes today.
 * Run: npm run verify:cloudflare-ranges. Exits 1 on drift or a failed fetch.
 */
import { CLOUDFLARE_RANGES } from "../src/lib/cloudflare-ranges"

async function published(url: string): Promise<string[]> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  const ranges = (await response.text()).split(/\s+/).filter(Boolean)
  if (ranges.length === 0 || !ranges.every((range) => /^[0-9a-f.:]+\/\d+$/i.test(range))) {
    throw new Error(`${url} did not return a list of ranges`)
  }
  return ranges
}

async function main() {
  const live = [
    ...(await published("https://www.cloudflare.com/ips-v4")),
    ...(await published("https://www.cloudflare.com/ips-v6")),
  ]
  const added = live.filter((range) => !CLOUDFLARE_RANGES.includes(range))
  const dropped = CLOUDFLARE_RANGES.filter((range) => !live.includes(range))
  if (added.length === 0 && dropped.length === 0) {
    console.log(`No drift: ${live.length} ranges match.`)
    return
  }
  console.error("Cloudflare ranges drifted.", { added, dropped })
  process.exitCode = 1
}

main().catch((error) => {
  console.error("Could not check Cloudflare ranges:", error)
  process.exitCode = 1
})
