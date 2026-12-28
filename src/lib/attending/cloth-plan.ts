export interface Tile {
  motif: number
  turn: number
  order: number
}

function generator(seed: string) {
  let state = 2166136261
  for (const ch of seed) state = Math.imul(state ^ ch.codePointAt(0)!, 16777619)
  return (limit: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor(state / 4294967296 * limit)
  }
}

export function kangaPlan(name: string, shuffle: number) {
  const pick = generator(`${name}:${shuffle}`)
  const motif = pick(6)
  return {
    motif, companion: (motif + 1 + pick(5)) % 6, turn: pick(4), rhythm: 2 + pick(3),
    corner: pick(2), ground: pick(3), ornament: pick(4),
    reeds: 32 + 4 * pick(10), binding: 2 + pick(6), twist: pick(2) ? 1 : -1,
    plaits: 24 + 2 * pick(15), weave: pick(3), dash: 2 + pick(4),
  }
}

export type KangaPlan = ReturnType<typeof kangaPlan>

// Cycle shorter names to the selvage. For longer names fold the remaining
// letters back into their column so the final letter also affects the cloth.
export function nameClothPlan(name: string, shuffle: number, count: number): Tile[] {
  const pick = generator(`${name}:${shuffle}`)
  const letters = Array.from(name.normalize().replace(/\s/g, "") || " ")
  const tiles = Array.from({ length: count }, () => ({ motif: pick(6), turn: pick(4), order: pick(6) }))
  for (let i = 0; i < Math.max(count, letters.length); i++) {
    const tile = tiles[i % count]
    const code = letters[i % letters.length].codePointAt(0)!
    tile.motif = (tile.motif + code) % 6
    tile.turn = (tile.turn + code) % 4
    tile.order = (tile.order + Math.floor(code / 4)) % 6
  }
  return tiles
}
