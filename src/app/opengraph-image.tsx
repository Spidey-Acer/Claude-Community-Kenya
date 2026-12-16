import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Learn Claude with people near you. — Claude Community Kenya"

export default function Image() {
  return socialCard("Learn Claude with people near you.", "Community")
}
