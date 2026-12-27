/** A chart of nothing or of one row says nothing: a sentence instead. `null` when there is enough. */
export function sparse(count: number, one: string, many: string): string | null {
  if (count > 1) return null
  return count === 1 ? `1 ${one} so far, too few to chart.` : `No ${many} yet.`
}
