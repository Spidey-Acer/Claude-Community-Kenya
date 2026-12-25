/** Long lists (people, teams) are shown a screenful at a time. */
export const STEP = 25

export function takeStep<T>(items: T[], shown: number): { visible: T[]; rest: number; next: number } {
  const visible = items.slice(0, shown)
  const rest = items.length - visible.length
  return { visible, rest, next: Math.min(rest, STEP) }
}
