export type Settled<T> = { ok: true; value: T } | { ok: false }

/** A panel's data, or the fact that it could not load. The reason goes to the server log. */
export function settle<T>(work: Promise<T>): Promise<Settled<T>> {
  return work.then(
    (value) => ({ ok: true as const, value }),
    (error) => {
      console.error("[admin dashboard]", error)
      return { ok: false as const }
    },
  )
}
