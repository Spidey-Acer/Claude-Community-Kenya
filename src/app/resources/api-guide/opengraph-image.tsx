import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Claude API guide — Claude Community Kenya"

export default function Image() {
  return socialCard("Claude API guide", "Learn")
}
