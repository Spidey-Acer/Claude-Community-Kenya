/** The card designs on offer. Add one here and the card page shows a picker. */
import { drawCard } from "./compose-card"

export interface CardDesign {
  id: string
  name: string
  /** Sayings printed by the design. The present card has none. */
  lines: string[]
  draw: typeof drawCard
}

export const designs: CardDesign[] = [{ id: "classic", name: "Classic", lines: [], draw: drawCard }]
