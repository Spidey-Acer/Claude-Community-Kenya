import type { ClothCard } from "./compose-cloth"

/** Every different card saves under its own name, so a phone does not ask "Download again?". */
export function cardFileName(eventSlug: string, { design, size, line, mix = 0, shuffle = 0 }: ClothCard): string {
  const words = line.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  return `${eventSlug}-${design}-${size}-${words}-${mix + 1}${shuffle ? `-${shuffle}` : ""}.jpg`
}
