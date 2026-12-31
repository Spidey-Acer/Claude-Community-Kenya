/** The Finale's two cards. Kanga comes first and is the one preselected. */
import { CARD_LINES } from "./card-lines"
import type { ClothDesign } from "./cloth-colours"
import { drawClothCard } from "./compose-cloth"

export interface ClothCardDesign {
  id: ClothDesign
  name: string
  lines: string[]
  draw: typeof drawClothCard
}

const lines: string[] = Object.values(CARD_LINES).flat()

export const CLOTH_DESIGNS: ClothCardDesign[] = [
  { id: "kanga", name: "Kanga", lines, draw: drawClothCard },
  { id: "name-cloth", name: "Name cloth", lines, draw: drawClothCard },
]
