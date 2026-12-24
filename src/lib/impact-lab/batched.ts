/**
 * Turn "do this for many" into a function callers use one at a time.
 *
 * The first call starts at once. Calls that arrive while it runs wait, then go
 * together in the next one, so a rush of N callers costs a few runs, not N.
 *
 * @param work Handles a batch of distinct keys. If it throws, everyone in that
 *   batch gets the error and later calls are unaffected.
 */
export function batched<V>(
  work: (keys: string[]) => Promise<ReadonlyMap<string, V>>
): (key: string) => Promise<V | undefined> {
  interface Waiter {
    key: string
    resolve: (value: V | undefined) => void
    reject: (reason: unknown) => void
  }
  let waiting: Waiter[] = []
  let running = false

  async function drain() {
    running = true
    while (waiting.length > 0) {
      const batch = waiting
      waiting = []
      try {
        const values = await work([...new Set(batch.map((w) => w.key))])
        for (const { key, resolve } of batch) resolve(values.get(key))
      } catch (error) {
        for (const { reject } of batch) reject(error)
      }
    }
    running = false
  }

  return (key) =>
    new Promise((resolve, reject) => {
      waiting.push({ key, resolve, reject })
      if (!running) void drain()
    })
}
