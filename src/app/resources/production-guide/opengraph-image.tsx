import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Production guide — Claude Community Kenya"

export default function Image() {
  return socialCard("Production guide", "Learn")
}
