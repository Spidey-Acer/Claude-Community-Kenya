import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Claude Code guide — Claude Community Kenya"

export default function Image() {
  return socialCard("Claude Code guide", "Learn")
}
