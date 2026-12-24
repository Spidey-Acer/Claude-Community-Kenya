/**
 * One read a minute per list, whatever the arguments: the in-memory TTL used by
 * `@/lib/social-links`. A failed read is never kept.
 */
const TTL_MS = 60 * 1000
const resets: (() => void)[] = []

export function cached<T>(read: () => Promise<T>): () => Promise<T> {
  let hit: { value: Promise<T>; expiresAt: number } | null = null
  resets.push(() => (hit = null))
  return () => {
    if (hit && hit.expiresAt > Date.now()) return hit.value
    const value = read()
    hit = { value, expiresAt: Date.now() + TTL_MS }
    value.catch(() => {
      if (hit?.value === value) hit = null
    })
    return value
  }
}

/** For tests. */
export function clearReaderCache() {
  resets.forEach((reset) => reset())
}
